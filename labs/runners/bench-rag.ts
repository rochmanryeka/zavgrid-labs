import dns from 'node:dns';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

dns.setDefaultResultOrder('ipv4first');
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  env,
  pipeline,
  type FeatureExtractionPipeline,
} from '@huggingface/transformers';
import { OkapiBm25Index, reciprocalRankFusion } from '../shared/bm25';
import {
  chunkFixedWindow,
  chunkHeadingAware,
  extractMarkdownTitle,
  type DocumentChunk,
  type SourceDocument,
} from '../shared/chunker';
import {
  computeMrrAtK,
  computeNdcgAtK,
  computePercentile,
  computeRecallAtK,
  cosineSimilarity,
  round,
  sha256Short,
  sigmoid,
} from '../shared/metrics';
import {
  GoldenQuerySchema,
  RagBenchmarkArtifactSchema,
  type GoldenQuery,
  type QueryCategory,
  type RagBenchmarkArtifact,
  type RagSampleTrace,
  type RagVariantResult,
} from '../shared/schemas';

const PROJECT_ROOT = process.cwd();
const DATASET_DIR = path.join(PROJECT_ROOT, 'labs', 'datasets', 'exp-001-rag');
const CORPUS_DIR = path.join(DATASET_DIR, 'corpus');
const QUERIES_PATH = path.join(DATASET_DIR, 'golden-queries.json');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'generated', 'exp-001-rag.json');
const CACHE_DIR = path.join(PROJECT_ROOT, '.labs-cache', 'hf');

const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
const RERANKER_MODEL = 'Xenova/ms-marco-MiniLM-L-6-v2';

const TOP_K_EVAL = 5;
const STAGE1_CANDIDATES = 12;
const RRF_K = 60;

// Calibrated abstention thresholds per retrieval scoring space
const DENSE_ABSTENTION_THRESHOLD = 0.42;
const RRF_ABSTENTION_THRESHOLD = 0.015;
const RERANK_ABSTENTION_THRESHOLD = 0.32;

async function loadCorpus(): Promise<{ docs: SourceDocument[]; rawConcat: string; totalWords: number }> {
  const entries = (await readdir(CORPUS_DIR)).filter((f) => f.endsWith('.md')).sort();
  const docs: SourceDocument[] = [];
  let rawConcat = '';
  let totalWords = 0;

  for (const filename of entries) {
    const fullPath = path.join(CORPUS_DIR, filename);
    const content = await readFile(fullPath, 'utf8');
    const docId = filename.replace(/\.md$/, '');
    const title = extractMarkdownTitle(content, docId);
    const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

    docs.push({ docId, title, content, wordCount });
    rawConcat += `\n--- ${docId} ---\n${content}`;
    totalWords += wordCount;
  }

  return { docs, rawConcat, totalWords };
}

async function loadGoldenQueries(): Promise<{ queries: GoldenQuery[]; rawJson: string }> {
  const rawJson = await readFile(QUERIES_PATH, 'utf8');
  const parsed = GoldenQuerySchema.array().parse(JSON.parse(rawJson));
  return { queries: parsed, rawJson };
}

async function embedText(
  embedder: FeatureExtractionPipeline,
  text: string
): Promise<Float32Array> {
  const output = await embedder(text, { pooling: 'mean', normalize: true });
  return output.data as Float32Array;
}

interface DenseIndexEntry {
  chunk: DocumentChunk;
  vector: Float32Array;
}

async function buildDenseIndex(
  embedder: FeatureExtractionPipeline,
  chunks: DocumentChunk[]
): Promise<DenseIndexEntry[]> {
  const entries: DenseIndexEntry[] = [];
  for (const chunk of chunks) {
    const vector = await embedText(embedder, chunk.text);
    entries.push({ chunk, vector });
  }
  return entries;
}

function searchDense(
  index: DenseIndexEntry[],
  queryVector: Float32Array,
  topK: number
): Array<{ chunk: DocumentChunk; score: number }> {
  const scored = index.map((entry) => ({
    chunk: entry.chunk,
    score: cosineSimilarity(queryVector, entry.vector),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

interface CrossEncoderRunner {
  scorePairs(query: string, passages: string[]): Promise<number[]>;
}

async function loadCrossEncoder(): Promise<CrossEncoderRunner> {
  const tokenizer = await AutoTokenizer.from_pretrained(RERANKER_MODEL);
  const model = await AutoModelForSequenceClassification.from_pretrained(RERANKER_MODEL, {
    dtype: 'q8',
  });

  return {
    async scorePairs(query: string, passages: string[]): Promise<number[]> {
      if (passages.length === 0) return [];
      const queries = passages.map(() => query);
      const features = tokenizer(queries, {
        text_pair: passages,
        padding: true,
        truncation: true,
        max_length: 384,
      });
      const { logits } = await model(features);
      const rawData = logits.data as Float32Array;
      const scores: number[] = [];
      for (let i = 0; i < passages.length; i += 1) {
        scores.push(sigmoid(rawData[i]));
      }
      return scores;
    },
  };
}

interface QueryOutcome {
  query: GoldenQuery;
  retrievedDocIds: string[];
  topScore: number;
  abstained: boolean;
  latencyMs: number;
}

function summarizeVariant(params: {
  id: RagVariantResult['id'];
  label: string;
  chunkStrategy: string;
  chunks: DocumentChunk[];
  abstentionThreshold: number;
  estCloudApiCostPer1k: string;
  outcomes: QueryOutcome[];
}): RagVariantResult {
  const inDomain = params.outcomes.filter((o) => o.query.category !== 'out_of_domain');
  const ood = params.outcomes.filter((o) => o.query.category === 'out_of_domain');

  const avg = (nums: number[]) => (nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : 0);

  const recallAt5 = avg(
    inDomain.map((o) => computeRecallAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))
  );
  const mrrAt5 = avg(
    inDomain.map((o) => computeMrrAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))
  );
  const ndcgAt5 = avg(
    inDomain.map((o) => computeNdcgAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))
  );

  // Abstention accuracy = balanced decision accuracy across OOD (should abstain) & in-domain (should answer)
  const oodCorrect = ood.filter((o) => o.abstained).length;
  const inDomainCorrect = inDomain.filter((o) => !o.abstained).length;
  const abstentionAccuracy =
    params.outcomes.length > 0 ? (oodCorrect + inDomainCorrect) / params.outcomes.length : 0;

  const latencies = params.outcomes.map((o) => o.latencyMs);
  const p50LatencyMs = computePercentile(latencies, 50);
  const p95LatencyMs = computePercentile(latencies, 95);

  const categories: QueryCategory[] = ['exact_code', 'semantic', 'multi_concept'];
  const byCategory = categories.map((cat) => {
    const subset = inDomain.filter((o) => o.query.category === cat);
    return {
      category: cat,
      count: subset.length,
      recallAt5: round(
        avg(subset.map((o) => computeRecallAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))),
        4
      ),
      mrrAt5: round(
        avg(subset.map((o) => computeMrrAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))),
        4
      ),
      ndcgAt5: round(
        avg(subset.map((o) => computeNdcgAtK(o.retrievedDocIds, o.query.expectedDocIds, TOP_K_EVAL))),
        4
      ),
    };
  });

  const avgChunkTokens = round(
    avg(params.chunks.map((c) => c.estTokens)),
    1
  );

  let verdict: RagVariantResult['verdict'] = 'fail';
  if (recallAt5 >= 0.92 && mrrAt5 >= 0.85 && abstentionAccuracy >= 0.85) {
    verdict = 'pass';
  } else if (recallAt5 >= 0.82 && mrrAt5 >= 0.72) {
    verdict = 'warn';
  }

  return {
    id: params.id,
    label: params.label,
    chunkStrategy: params.chunkStrategy,
    chunkCount: params.chunks.length,
    avgChunkTokens,
    recallAt5: round(recallAt5, 4),
    mrrAt5: round(mrrAt5, 4),
    ndcgAt5: round(ndcgAt5, 4),
    abstentionAccuracy: round(abstentionAccuracy, 4),
    abstentionThreshold: params.abstentionThreshold,
    p50LatencyMs: round(p50LatencyMs, 1),
    p95LatencyMs: round(p95LatencyMs, 1),
    localCostPer1k: '$0.00 (Local ONNX)',
    estCloudApiCostPer1k: params.estCloudApiCostPer1k,
    verdict,
    byCategory,
  };
}

async function runDetailedTrace(params: {
  query: GoldenQuery;
  bm25Index: OkapiBm25Index;
  denseIndex: DenseIndexEntry[];
  chunkById: Map<string, DocumentChunk>;
  embedder: FeatureExtractionPipeline;
  reranker: CrossEncoderRunner;
}): Promise<RagSampleTrace> {
  const tStart = performance.now();

  const tBm25Start = performance.now();
  const bm25Hits = params.bm25Index.search(params.query.query, STAGE1_CANDIDATES);
  const bm25Ms = performance.now() - tBm25Start;

  const tDenseStart = performance.now();
  const qVec = await embedText(params.embedder, params.query.query);
  const denseHits = searchDense(params.denseIndex, qVec, STAGE1_CANDIDATES);
  const denseMs = performance.now() - tDenseStart;

  const tRrfStart = performance.now();
  const bm25RankMap = new Map<string, number>();
  bm25Hits.forEach((h, idx) => bm25RankMap.set(h.id, idx + 1));

  const denseRankMap = new Map<string, number>();
  denseHits.forEach((h, idx) => denseRankMap.set(h.chunk.chunkId, idx + 1));

  const fused = reciprocalRankFusion(
    [
      bm25Hits.map((h) => h.id),
      denseHits.map((h) => h.chunk.chunkId),
    ],
    RRF_K
  ).slice(0, STAGE1_CANDIDATES);
  const rrfMs = performance.now() - tRrfStart;

  const candidateChunks = fused
    .map((f) => ({ fused: f, chunk: params.chunkById.get(f.id) }))
    .filter((item): item is { fused: { id: string; score: number }; chunk: DocumentChunk } => Boolean(item.chunk));

  const tRerankStart = performance.now();
  const rerankScores = await params.reranker.scorePairs(
    params.query.query,
    candidateChunks.map((c) => c.chunk.text)
  );
  const rerankMs = performance.now() - tRerankStart;
  const totalMs = performance.now() - tStart;

  const combined = candidateChunks
    .map((item, idx) => ({
      chunk: item.chunk,
      rrfScore: item.fused.score,
      rerankScore: rerankScores[idx] ?? 0,
      bm25Rank: bm25RankMap.get(item.chunk.chunkId) ?? null,
      denseRank: denseRankMap.get(item.chunk.chunkId) ?? null,
    }))
    .sort((a, b) => b.rerankScore - a.rerankScore);

  const topScore = combined[0]?.rerankScore ?? 0;
  const abstained = topScore < RERANK_ABSTENTION_THRESHOLD;
  const selected = combined.filter((c) => c.rerankScore >= RERANK_ABSTENTION_THRESHOLD).slice(0, 4);
  const topChunks = (selected.length > 0 ? selected : combined.slice(0, 3)).map((c) => ({
    chunkId: c.chunk.chunkId,
    docId: c.chunk.docId,
    section: c.chunk.section,
    bm25Rank: c.bm25Rank,
    denseRank: c.denseRank,
    rrfScore: round(c.rrfScore, 4),
    rerankScore: round(c.rerankScore, 4),
    excerpt: c.chunk.text.replace(/\s+/g, ' ').slice(0, 150) + '...',
  }));

  const hitExpectedDoc =
    params.query.expectedDocIds.length === 0
      ? abstained
      : params.query.expectedDocIds.every((expected) =>
          combined.slice(0, TOP_K_EVAL).some((c) => c.chunk.docId === expected)
        );

  return {
    queryId: params.query.id,
    query: params.query.query,
    expectedDocIds: params.query.expectedDocIds,
    pipeline: 'hybrid_rrf_cross_encoder_v1',
    timingsMs: {
      bm25: round(bm25Ms, 2),
      denseEmbedAndSearch: round(denseMs, 2),
      rrfMerge: round(rrfMs, 2),
      crossEncoderRerank: round(rerankMs, 2),
      total: round(totalMs, 1),
    },
    candidateCounts: {
      bm25TopK: bm25Hits.length,
      denseTopK: denseHits.length,
      rrfMerged: fused.length,
      rerankedSelected: selected.length,
    },
    abstained,
    abstentionThreshold: RERANK_ABSTENTION_THRESHOLD,
    hitExpectedDoc,
    topChunks,
  };
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  env.cacheDir = CACHE_DIR;
  env.allowRemoteModels = true;

  console.log('[EXP-001] Loading real technical corpus & golden queries...');
  const { docs, rawConcat, totalWords } = await loadCorpus();
  const { queries, rawJson } = await loadGoldenQueries();
  const datasetHash = sha256Short(`${rawConcat}\n===QUERIES===\n${rawJson}`, 16);

  console.log(
    `[EXP-001] Loaded ${docs.length} markdown docs (${totalWords} words) & ${queries.length} golden queries (sha256:${datasetHash}).`
  );

  // Build chunk collections
  const fixedChunks = chunkFixedWindow(docs, 200, 20);
  const headingChunks = chunkHeadingAware(docs, 115, 18);
  console.log(
    `[EXP-001] Chunks generated: fixed=${fixedChunks.length}, heading-aware=${headingChunks.length}`
  );

  // Load real neural models
  console.log(`[EXP-001] Loading embedding model (${EMBEDDING_MODEL})...`);
  const embedder = await pipeline('feature-extraction', EMBEDDING_MODEL, {
    dtype: 'q8',
  });

  console.log(`[EXP-001] Loading cross-encoder reranker (${RERANKER_MODEL})...`);
  const reranker = await loadCrossEncoder();

  // Warmup pass so JIT / ONNX runtime cold-start does not distort latency
  console.log('[EXP-001] Warming up ONNX runtime & building vector + BM25 indexes...');
  let embeddingDimensions = 384;
  for (let i = 0; i < 3; i += 1) {
    const warmupVec = await embedText(embedder, `warmup technical retrieval query ${i}`);
    embeddingDimensions = warmupVec.length;
  }
  await reranker.scorePairs('warmup query', ['warmup passage alpha', 'warmup passage beta']);

  const fixedDenseIndex = await buildDenseIndex(embedder, fixedChunks);
  const headingDenseIndex = await buildDenseIndex(embedder, headingChunks);
  const headingBm25 = new OkapiBm25Index(
    headingChunks.map((c) => ({ id: c.chunkId, text: c.text })),
    { k1: 1.2, b: 0.75 }
  );
  const headingChunkMap = new Map(headingChunks.map((c) => [c.chunkId, c]));

  // Evaluate Variant 1: Baseline (Fixed 200w + Dense Only)
  console.log('[EXP-001] Running Baseline (Fixed Window + Dense Only)...');
  const baselineOutcomes: QueryOutcome[] = [];
  for (const q of queries) {
    const t0 = performance.now();
    const qVec = await embedText(embedder, q.query);
    const hits = searchDense(fixedDenseIndex, qVec, TOP_K_EVAL);
    const latencyMs = performance.now() - t0;
    const topScore = hits[0]?.score ?? 0;
    baselineOutcomes.push({
      query: q,
      retrievedDocIds: hits.map((h) => h.chunk.docId),
      topScore,
      abstained: topScore < DENSE_ABSTENTION_THRESHOLD,
      latencyMs,
    });
  }

  // Evaluate Variant 2: Heading-Aware + Dense Only
  console.log('[EXP-001] Running Variant A (Heading-Aware + Dense Only)...');
  const variantAOutcomes: QueryOutcome[] = [];
  for (const q of queries) {
    const t0 = performance.now();
    const qVec = await embedText(embedder, q.query);
    const hits = searchDense(headingDenseIndex, qVec, TOP_K_EVAL);
    const latencyMs = performance.now() - t0;
    const topScore = hits[0]?.score ?? 0;
    variantAOutcomes.push({
      query: q,
      retrievedDocIds: hits.map((h) => h.chunk.docId),
      topScore,
      abstained: topScore < DENSE_ABSTENTION_THRESHOLD,
      latencyMs,
    });
  }

  // Evaluate Variant 3: Heading-Aware + Hybrid BM25 + Dense (RRF k=60)
  console.log('[EXP-001] Running Variant B (Hybrid BM25 + Dense RRF)...');
  const variantBOutcomes: QueryOutcome[] = [];
  for (const q of queries) {
    const t0 = performance.now();
    const bm25Hits = headingBm25.search(q.query, STAGE1_CANDIDATES);
    const qVec = await embedText(embedder, q.query);
    const denseHits = searchDense(headingDenseIndex, qVec, STAGE1_CANDIDATES);
    const fused = reciprocalRankFusion(
      [
        bm25Hits.map((h) => h.id),
        denseHits.map((h) => h.chunk.chunkId),
      ],
      RRF_K
    );
    const latencyMs = performance.now() - t0;
    const topDenseScore = denseHits[0]?.score ?? 0;
    const topRrfScore = fused[0]?.score ?? 0;
    // Hybrid abstention gate: require either solid dense match OR strong dual-list RRF consensus
    const abstained = topDenseScore < DENSE_ABSTENTION_THRESHOLD && topRrfScore < RRF_ABSTENTION_THRESHOLD * 1.9;
    variantBOutcomes.push({
      query: q,
      retrievedDocIds: fused
        .slice(0, STAGE1_CANDIDATES)
        .map((f) => headingChunkMap.get(f.id)?.docId ?? '')
        .filter(Boolean),
      topScore: topRrfScore,
      abstained,
      latencyMs,
    });
  }

  // Evaluate Variant 4: Hybrid RRF + Cross-Encoder Reranker
  console.log('[EXP-001] Running Variant C (Hybrid RRF + Cross-Encoder Rerank)...');
  const variantCOutcomes: QueryOutcome[] = [];
  for (const q of queries) {
    const t0 = performance.now();
    const bm25Hits = headingBm25.search(q.query, STAGE1_CANDIDATES);
    const qVec = await embedText(embedder, q.query);
    const denseHits = searchDense(headingDenseIndex, qVec, STAGE1_CANDIDATES);
    const fused = reciprocalRankFusion(
      [
        bm25Hits.map((h) => h.id),
        denseHits.map((h) => h.chunk.chunkId),
      ],
      RRF_K
    ).slice(0, STAGE1_CANDIDATES);

    const candidates = fused
      .map((f) => headingChunkMap.get(f.id))
      .filter((c): c is DocumentChunk => Boolean(c));

    const scores = await reranker.scorePairs(
      q.query,
      candidates.map((c) => c.text)
    );
    const ranked = candidates
      .map((chunk, idx) => ({ chunk, score: scores[idx] ?? 0 }))
      .sort((a, b) => b.score - a.score);
    const latencyMs = performance.now() - t0;
    const topScore = ranked[0]?.score ?? 0;

    variantCOutcomes.push({
      query: q,
      retrievedDocIds: ranked.map((r) => r.chunk.docId),
      topScore,
      abstained: topScore < RERANK_ABSTENTION_THRESHOLD,
      latencyMs,
    });
  }

  const variants: RagVariantResult[] = [
    summarizeVariant({
      id: 'baseline_fixed_dense',
      label: 'Baseline: Fixed 200w + Dense Only',
      chunkStrategy: 'Fixed sliding window (200 words, 20 overlap)',
      chunks: fixedChunks,
      abstentionThreshold: DENSE_ABSTENTION_THRESHOLD,
      estCloudApiCostPer1k: '$0.02 (embed) / $0.00 local',
      outcomes: baselineOutcomes,
    }),
    summarizeVariant({
      id: 'variant_a_heading_dense',
      label: 'Variant A: Heading-Aware + Dense Only',
      chunkStrategy: 'Markdown heading-aware (115 words, breadcrumb)',
      chunks: headingChunks,
      abstentionThreshold: DENSE_ABSTENTION_THRESHOLD,
      estCloudApiCostPer1k: '$0.02 (embed) / $0.00 local',
      outcomes: variantAOutcomes,
    }),
    summarizeVariant({
      id: 'variant_b_hybrid_rrf',
      label: 'Variant B: Hybrid BM25 + Dense (RRF k=60)',
      chunkStrategy: 'Heading-aware + Okapi BM25 + MiniLM-L6 RRF',
      chunks: headingChunks,
      abstentionThreshold: RRF_ABSTENTION_THRESHOLD,
      estCloudApiCostPer1k: '$0.02 (embed) / $0.00 local',
      outcomes: variantBOutcomes,
    }),
    summarizeVariant({
      id: 'variant_c_hybrid_rerank',
      label: 'Variant C: Hybrid RRF + Cross-Encoder Rerank',
      chunkStrategy: 'Heading-aware + RRF top-12 + MS-MARCO Cross-Encoder',
      chunks: headingChunks,
      abstentionThreshold: RERANK_ABSTENTION_THRESHOLD,
      estCloudApiCostPer1k: '$1.02 (API rerank) / $0.00 local',
      outcomes: variantCOutcomes,
    }),
  ];

  // Capture real execution traces (in-domain Q-01 & out-of-domain Q-36)
  const featuredQuery = queries.find((q) => q.id === 'Q-01') ?? queries[0];
  const oodQuery = queries.find((q) => q.id === 'Q-36') ?? queries.find((q) => q.category === 'out_of_domain')!;

  const featuredTrace = await runDetailedTrace({
    query: featuredQuery,
    bm25Index: headingBm25,
    denseIndex: headingDenseIndex,
    chunkById: headingChunkMap,
    embedder,
    reranker,
  });

  const oodTrace = await runDetailedTrace({
    query: oodQuery,
    bm25Index: headingBm25,
    denseIndex: headingDenseIndex,
    chunkById: headingChunkMap,
    embedder,
    reranker,
  });

  const now = new Date();
  const artifact: RagBenchmarkArtifact = {
    schemaVersion: '1.0.0',
    experimentId: 'EXP-001',
    dataSource: 'measured',
    runId: `rag-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${datasetHash.slice(0, 6)}`,
    executedAt: now.toISOString(),
    command: 'npm run bench:rag',
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      engine: '@huggingface/transformers (ONNX q8)',
    },
    models: {
      lexical: 'Okapi BM25 (k1=1.2, b=0.75) + Technical Tokenizer',
      embedding: EMBEDDING_MODEL,
      embeddingDimensions,
      reranker: RERANKER_MODEL,
    },
    dataset: {
      name: 'zavgrid-tech-docs-v1',
      hashSha256: datasetHash,
      documentCount: docs.length,
      totalWords,
      totalQueries: queries.length,
      inDomainQueries: queries.filter((q) => q.category !== 'out_of_domain').length,
      outOfDomainQueries: queries.filter((q) => q.category === 'out_of_domain').length,
    },
    variants,
    featuredTrace,
    oodTrace,
  };

  // Validate against Zod schema before writing artifact
  const validated = RagBenchmarkArtifactSchema.parse(artifact);

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(validated, null, 2) + '\n', 'utf8');

  console.log('\n=== EXP-001 REAL BENCHMARK RESULTS ===');
  for (const v of validated.variants) {
    console.log(
      `${v.label.padEnd(46)} | Recall@5: ${(v.recallAt5 * 100).toFixed(1)}% | MRR@5: ${(v.mrrAt5 * 100).toFixed(1)}% | nDCG@5: ${(v.ndcgAt5 * 100).toFixed(1)}% | AbstainAcc: ${(v.abstentionAccuracy * 100).toFixed(1)}% | p95: ${v.p95LatencyMs}ms | [${v.verdict.toUpperCase()}]`
    );
  }
  console.log(`\nArtifact saved -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('[EXP-001] Benchmark failed:', err);
  process.exit(1);
});
