import * as React from 'react';
import {
  CheckCircle2,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import exp001Artifact from '@/data/generated/exp-001-rag.json';
import exp002Artifact from '@/data/generated/exp-002-harness.json';
import exp003Artifact from '@/data/generated/exp-003-evals.json';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/types';
import { OkapiBm25Index, reciprocalRankFusion, tokenizeTechnical } from '../../../labs/shared/bm25';

type WorkbenchTab = 'rag' | 'harness' | 'evals';

interface LabWorkbenchProps {
  locale: Locale;
}

/* --------------------------------------------------------------------------
   1. RAG CHUNKER & HYBRID RRF SIMULATOR
   -------------------------------------------------------------------------- */

const SAMPLE_CORPUS = `# Webhook Delivery & Retry Policy
Zavgrid sends signed JSON webhooks over HTTPS using HMAC-SHA256 in the X-Zavgrid-Signature header. Receivers must respond with HTTP 2xx within 5 seconds. Failed deliveries retry with exponential backoff at 1m, 5m, 30m, and 2h intervals.

# Error Code HTTP 422 on invoice.paid
An HTTP 422 Unprocessable Entity during invoice.paid webhook retry almost always indicates an Idempotency-Key collision or strict JSON schema drift where the receiver rejects the newly added tax_breakdown_idr object. Inspect the payload_version header and ensure your Zod validator accepts optional fields or pins API version 2026-04.

# Retrieval & Hybrid Ranking Notes
Pure dense embedding models perform well on paraphrased conceptual questions, but frequently miss exact error codes such as HTTP 422, invoice.paid, or X-Zavgrid-Signature. Reciprocal Rank Fusion (RRF with k=60) merges BM25 lexical rankings with semantic vector rankings without brittle score scaling.

# Abstention & Grounded Citations
Production RAG pipelines must enforce a minimum reranker score floor of 0.32. When no retrieved chunk exceeds this threshold, the generator must abstain instead of synthesizing unverified claims. Every factual sentence in a grounded answer maps to an explicit chunk_id.`;

const SEMANTIC_SYNONYMS: Record<string, string[]> = {
  webhook: ['https', 'signature', 'hmac', 'delivery', 'retry', 'payload'],
  error: ['422', 'failed', 'rejects', 'collision', 'drift', 'schema'],
  invoice: ['invoice.paid', 'tax_breakdown_idr', 'idempotency-key'],
  rag: ['retrieval', 'hybrid', 'bm25', 'rrf', 'dense', 'embedding', 'reranker'],
  hallucination: ['abstain', 'abstention', 'citation', 'grounded', 'unverified', 'threshold'],
};

interface ComputedChunk {
  id: string;
  index: number;
  text: string;
  wordCount: number;
  estTokens: number;
  lexicalScore: number;
  semanticScore: number;
  rrfScore: number;
}

function buildChunksAndRank(
  source: string,
  chunkWords: number,
  overlapWords: number,
  query: string,
  mode: 'lexical' | 'hybrid'
): ComputedChunk[] {
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const step = Math.max(10, chunkWords - Math.min(overlapWords, chunkWords - 10));
  const rawChunks: { id: string; index: number; text: string; wordCount: number }[] = [];

  for (let start = 0; start < words.length; start += step) {
    const slice = words.slice(start, start + chunkWords);
    if (slice.length === 0) break;
    rawChunks.push({
      id: `chk_${String(rawChunks.length + 1).padStart(3, '0')}`,
      index: rawChunks.length,
      text: slice.join(' '),
      wordCount: slice.length,
    });
    if (start + chunkWords >= words.length) break;
  }

  // Real Okapi BM25 index (k1=1.2, b=0.75) shared directly with EXP-001 runner
  const bm25 = new OkapiBm25Index(
    rawChunks.map((c) => ({ id: c.id, text: c.text })),
    { k1: 1.2, b: 0.75 }
  );
  const bm25Hits = bm25.search(query, rawChunks.length);
  const bm25ScoreMap = new Map(bm25Hits.map((h) => [h.id, h.score]));
  const maxBm25 = bm25Hits[0]?.score ?? 0;

  // Expanded conceptual lexical projection for client-side hybrid comparison
  const qTokens = tokenizeTechnical(query);
  const expandedConceptTokens = new Set<string>(qTokens);
  for (const qt of qTokens) {
    for (const [concept, related] of Object.entries(SEMANTIC_SYNONYMS)) {
      if (qt.includes(concept) || related.some((r) => qt.includes(r))) {
        expandedConceptTokens.add(concept);
        related.forEach((r) => expandedConceptTokens.add(r));
      }
    }
  }

  const scored = rawChunks.map((chunk) => {
    const rawBm25 = bm25ScoreMap.get(chunk.id) ?? 0;
    const normalizedBm25 = maxBm25 > 0 ? Math.min(1, rawBm25 / Math.max(maxBm25, 2.5)) : 0;

    const cTokens = tokenizeTechnical(chunk.text);
    const cSet = new Set(cTokens);
    let conceptHits = 0;
    expandedConceptTokens.forEach((ct) => {
      if (cSet.has(ct)) conceptHits += 1;
    });
    const semanticScore =
      expandedConceptTokens.size > 0
        ? Math.min(0.98, (conceptHits / Math.min(8, expandedConceptTokens.size)) * 0.92)
        : 0;

    return {
      ...chunk,
      estTokens: Math.round(chunk.wordCount * 1.32),
      lexicalScore: Number(normalizedBm25.toFixed(3)),
      semanticScore: Number(semanticScore.toFixed(3)),
      rrfScore: 0,
    };
  });

  const lexList = bm25Hits.map((h) => h.id);
  const semList = [...scored]
    .filter((s) => s.semanticScore > 0)
    .sort((a, b) => b.semanticScore - a.semanticScore)
    .map((s) => s.id);

  const rrfList =
    mode === 'lexical'
      ? reciprocalRankFusion([lexList], 60)
      : reciprocalRankFusion([lexList, semList], 60);
  const rrfMap = new Map(rrfList.map((r) => [r.id, r.score]));

  return scored
    .map((item) => ({
      ...item,
      rrfScore: Number((rrfMap.get(item.id) ?? 0).toFixed(4)),
    }))
    .sort((a, b) => b.rrfScore - a.rrfScore || b.lexicalScore - a.lexicalScore);
}

function RagWorkbench({ locale }: { locale: Locale }) {
  const [corpus, setCorpus] = React.useState(SAMPLE_CORPUS);
  const [query, setQuery] = React.useState(
    'Why does invoice.paid webhook fail with HTTP 422 on retry?'
  );
  const [chunkSize, setChunkSize] = React.useState(52);
  const [overlap, setOverlap] = React.useState(12);
  const [topK, setTopK] = React.useState(3);
  const [mode, setMode] = React.useState<'lexical' | 'hybrid'>('hybrid');

  const rankedChunks = React.useMemo(
    () => buildChunksAndRank(corpus, chunkSize, overlap, query, mode),
    [corpus, chunkSize, overlap, query, mode]
  );

  const topScore = rankedChunks[0]
    ? Math.max(rankedChunks[0].lexicalScore, rankedChunks[0].semanticScore)
    : 0;
  const shouldAbstain = topScore < 0.25;

  const presetQueries = [
    'Why does invoice.paid webhook fail with HTTP 422 on retry?',
    'How does abstention prevent hallucinations in RAG?',
    'What is the weather in Tokyo tomorrow?',
  ];

  return (
    <div className="space-y-5">
      {/* Measured EXP-001 Neural ONNX Reference Strip */}
      <div className="zav-card overflow-hidden rounded-[12px]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
            {locale === 'id'
              ? 'REFERENSI NEURAL ONNX TERUKUR (EXP-001 · LIVE OKAPI BM25 DI BAWAH)'
              : 'MEASURED ONNX NEURAL REFERENCE (EXP-001 · LIVE OKAPI BM25 BELOW)'}
          </span>
          <Badge variant="pass">ARTIFACT · {exp001Artifact.runId}</Badge>
        </div>
        <div className="grid grid-cols-1 gap-px bg-[#E2E7EE] md:grid-cols-2">
          <div className="bg-white p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold text-[#007F99]">
                IN-DOMAIN · {exp001Artifact.featuredTrace.queryId}
              </span>
              <Badge variant="pass">
                RERANK {exp001Artifact.featuredTrace.topChunks[0]?.rerankScore}
              </Badge>
            </div>
            <p className="mt-1 font-medium text-[#111315]">
              {exp001Artifact.featuredTrace.query}
            </p>
            <div className="mt-1 font-mono text-[10.5px] text-[#525B66]">
              top={exp001Artifact.featuredTrace.topChunks[0]?.chunkId} · total=
              {exp001Artifact.featuredTrace.timingsMs.total}ms · selected=
              {exp001Artifact.featuredTrace.candidateCounts.rerankedSelected}
            </div>
          </div>
          <div className="bg-white p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold text-[#B45309]">
                OOD ABSTENTION · {exp001Artifact.oodTrace.queryId}
              </span>
              <Badge variant="warn">
                ABSTAINED (SCORE {exp001Artifact.oodTrace.topChunks[0]?.rerankScore ?? 0})
              </Badge>
            </div>
            <p className="mt-1 font-medium text-[#111315]">
              {exp001Artifact.oodTrace.query}
            </p>
            <div className="mt-1 font-mono text-[10.5px] text-[#525B66]">
              rrf_merged={exp001Artifact.oodTrace.candidateCounts.rrfMerged} → reranked_selected=
              {exp001Artifact.oodTrace.candidateCounts.rerankedSelected} (floor{' '}
              {exp001Artifact.oodTrace.abstentionThreshold})
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Controls & corpus column */}
      <div className="space-y-4 lg:col-span-5">
        <div className="zav-card rounded-[12px] p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
              {locale === 'id' ? 'PARAMETER RETRIEVAL' : 'RETRIEVAL CONTROLS'}
            </span>
            <div className="inline-flex rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode('lexical')}
                className={cn(
                  'rounded-[6px] px-2.5 py-1 transition-colors cursor-pointer',
                  mode === 'lexical' ? 'bg-[#111315] text-white' : 'text-[#525B66]'
                )}
              >
                BM25 Only
              </button>
              <button
                type="button"
                onClick={() => setMode('hybrid')}
                className={cn(
                  'rounded-[6px] px-2.5 py-1 transition-colors cursor-pointer',
                  mode === 'hybrid' ? 'bg-[#007F99] text-white' : 'text-[#525B66]'
                )}
              >
                Hybrid RRF
              </button>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="rag-chunk-size" className="font-medium text-[#2D333B]">
                  {locale === 'id' ? 'Ukuran Chunk (kata)' : 'Chunk Size (words)'}
                </label>
                <span className="font-mono text-xs font-semibold text-[#007F99] zav-tabular">
                  {chunkSize} w (~{Math.round(chunkSize * 1.32)} tok)
                </span>
              </div>
              <input
                id="rag-chunk-size"
                type="range"
                min={25}
                max={100}
                step={1}
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="zav-slider mt-1"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="rag-overlap" className="font-medium text-[#2D333B]">
                  {locale === 'id' ? 'Overlap Antar Chunk' : 'Chunk Overlap'}
                </label>
                <span className="font-mono text-xs font-semibold text-[#111315] zav-tabular">
                  {overlap} w
                </span>
              </div>
              <input
                id="rag-overlap"
                type="range"
                min={0}
                max={30}
                step={2}
                value={overlap}
                onChange={(e) => setOverlap(Number(e.target.value))}
                className="zav-slider mt-1"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="rag-topk" className="font-medium text-[#2D333B]">
                  Top-K Context Budget
                </label>
                <span className="font-mono text-xs font-semibold text-[#111315] zav-tabular">
                  Top {topK}
                </span>
              </div>
              <input
                id="rag-topk"
                type="range"
                min={1}
                max={5}
                step={1}
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
                className="zav-slider mt-1"
              />
            </div>
          </div>
        </div>

        <div className="zav-card rounded-[12px] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="rag-corpus"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]"
            >
              {locale === 'id' ? 'DOKUMEN SUMBER (EDITABLE)' : 'SOURCE CORPUS (EDITABLE)'}
            </label>
            <span className="font-mono text-[11px] text-[#525B66] zav-tabular">
              {rankedChunks.length} chunks
            </span>
          </div>
          <textarea
            id="rag-corpus"
            value={corpus}
            maxLength={20000}
            onChange={(e) => setCorpus(e.target.value)}
            rows={9}
            className="w-full rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-3 font-mono text-[11.5px] leading-relaxed text-[#111315] focus:border-[#007F99] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Query + Ranked retrieval output */}
      <div className="space-y-4 lg:col-span-7">
        <div className="zav-card rounded-[12px] p-4 space-y-3">
          <label
            htmlFor="rag-query"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]"
          >
            {locale === 'id' ? 'UJI QUERY RETRIEVAL' : 'TEST RETRIEVAL QUERY'}
          </label>
          <input
            id="rag-query"
            type="text"
            value={query}
            maxLength={500}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-[8px] border border-[#C7D0DC] bg-white px-3 text-sm text-[#111315] focus:border-[#007F99] focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {presetQueries.map((pq) => (
              <button
                key={pq}
                type="button"
                onClick={() => setQuery(pq)}
                className="rounded-[6px] border border-[#E2E7EE] bg-[#F6F8FA] px-2.5 py-1 text-[11px] text-[#525B66] transition-colors hover:border-[#111315] hover:text-[#111315] cursor-pointer"
              >
                {pq}
              </button>
            ))}
          </div>
        </div>

        {/* Gate summary strip */}
        <div className="zav-card grid grid-cols-3 divide-x divide-[#E2E7EE] rounded-[12px] overflow-hidden">
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Abstention Guard
            </div>
            <div className="mt-1">
              {shouldAbstain ? (
                <Badge variant="warn">ABSTAIN · LOW SIGNAL</Badge>
              ) : (
                <Badge variant="pass">GROUNDED · PASS</Badge>
              )}
            </div>
          </div>
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Top Signal Score
            </div>
            <div className="mt-1 font-mono text-base font-bold text-[#111315] zav-tabular">
              {topScore.toFixed(3)}
            </div>
          </div>
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Injected Context
            </div>
            <div className="mt-1 font-mono text-base font-bold text-[#007F99] zav-tabular">
              {shouldAbstain
                ? '0 tok'
                : `${rankedChunks.slice(0, topK).reduce((s, c) => s + c.estTokens, 0)} tok`}
            </div>
          </div>
        </div>

        {/* Ranked chunks */}
        <div className="zav-card overflow-hidden rounded-[12px]">
          <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
              {locale === 'id' ? 'HASIL PERINGKAT CHUNK' : 'RANKED CHUNK CANDIDATES'}
            </span>
            <span className="font-mono text-[11px] text-[#525B66]">
              {mode === 'hybrid' ? 'RRF(k=60) = BM25 + Semantic' : 'BM25 Lexical Only'}
            </span>
          </div>

          <div className="divide-y divide-[#E2E7EE]">
            {rankedChunks.map((chunk, rankIdx) => {
              const selected = !shouldAbstain && rankIdx < topK;
              return (
                <div
                  key={chunk.id}
                  className={cn(
                    'p-4 transition-colors',
                    selected ? 'bg-[#E6F5F8]/45' : 'bg-white opacity-75'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] px-1.5 font-mono text-[10.5px] font-bold',
                          selected
                            ? 'bg-[#007F99] text-white'
                            : 'border border-[#E2E7EE] bg-[#F6F8FA] text-[#525B66]'
                        )}
                      >
                        #{rankIdx + 1}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#111315]">
                        {chunk.id}
                      </span>
                      {selected && <Badge variant="accent">IN CONTEXT</Badge>}
                    </div>

                    <div className="flex items-center gap-3 font-mono text-[11px] text-[#525B66] zav-tabular">
                      <span>LEX: {chunk.lexicalScore.toFixed(2)}</span>
                      <span>SEM: {chunk.semanticScore.toFixed(2)}</span>
                      <span className="font-semibold text-[#111315]">
                        RRF: {chunk.rrfScore.toFixed(4)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#2D333B]">
                    {chunk.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   2. AGENT HARNESS STATE MACHINE SIMULATOR
   -------------------------------------------------------------------------- */

interface HarnessStepEvent {
  step: number;
  phase: 'PLAN' | 'VALIDATE' | 'EXECUTE' | 'RETRY' | 'RECOVER' | 'SYNTHESIZE' | 'HALT';
  status: 'pass' | 'warn' | 'fail';
  tokens: number;
  latencyMs: number;
  message: string;
  detail: string;
}

function buildHarnessSequence(
  maxSteps: number,
  strictSchema: boolean,
  autoRetry: boolean
): HarnessStepEvent[] {
  const events: HarnessStepEvent[] = [
    {
      step: 1,
      phase: 'PLAN',
      status: 'pass',
      tokens: 390,
      latencyMs: 280,
      message: 'Model proposed tool_call("query_overdue_invoices", { days: "30", limit: 25 })',
      detail: 'Note: "days" emitted as string instead of integer by model.',
    },
  ];

  if (strictSchema) {
    events.push({
      step: 2,
      phase: 'VALIDATE',
      status: 'warn',
      tokens: 145,
      latencyMs: 4,
      message: 'Zod contract rejected arg "days" (expected number) -> returned typed hint to LLM',
      detail: 'Model self-corrected to { days: 30, limit: 25 } within 1 guided retry.',
    });
  } else {
    events.push({
      step: 2,
      phase: 'EXECUTE',
      status: 'fail',
      tokens: 90,
      latencyMs: 185,
      message: 'Downstream SQL API returned HTTP 400 Bad Request due to unvalidated string arg',
      detail: 'Enable Strict Schema Validation to catch malformed tool args pre-flight.',
    });
    return events;
  }

  if (maxSteps < 3) {
    events.push({
      step: 3,
      phase: 'HALT',
      status: 'warn',
      tokens: 0,
      latencyMs: 1,
      message: `Budget envelope triggered: maxSteps (${maxSteps}) reached safely without runaway loop.`,
      detail: 'Increase Max Steps >= 4 to let execution complete.',
    });
    return events;
  }

  if (autoRetry) {
    events.push({
      step: 3,
      phase: 'RECOVER',
      status: 'warn',
      tokens: 110,
      latencyMs: 740,
      message: 'Upstream API timeout on attempt 1 -> circuit retry succeeded on attempt 2 (14 rows)',
      detail: 'Backoff 400ms · idempotency_key="run_9021_step3" preserved.',
    });
  } else {
    events.push({
      step: 3,
      phase: 'EXECUTE',
      status: 'fail',
      tokens: 110,
      latencyMs: 5000,
      message: 'Upstream API timed out at 5,000ms and auto-retry is disabled -> task aborted cleanly.',
      detail: 'Enable Auto-Retry on Tool Timeout to recover transient failures.',
    });
    return events;
  }

  if (maxSteps < 4) {
    events.push({
      step: 4,
      phase: 'HALT',
      status: 'warn',
      tokens: 0,
      latencyMs: 1,
      message: `Budget envelope triggered: maxSteps (${maxSteps}) reached before final synthesis.`,
      detail: 'Increase Max Steps >= 4 to complete synthesis.',
    });
    return events;
  }

  events.push({
    step: 4,
    phase: 'SYNTHESIZE',
    status: 'pass',
    tokens: 520,
    latencyMs: 410,
    message: 'Generated structured escalation brief with 14 verified invoice IDs & replay trace.',
    detail: 'Output schema PASS · 0 unverified fields · persisted to trace ledger.',
  });

  return events;
}

type HarnessMode = 'simulator' | 'measured_compound' | 'measured_loop';

interface ArtifactTraceLike {
  steps: Array<{
    step: number;
    phase: string;
    status: string;
    tokens: number;
    latencyMs: number;
    summary: string;
    payload: Record<string, unknown>;
  }>;
}

function mapArtifactTraceToEvents(trace: ArtifactTraceLike): HarnessStepEvent[] {
  return trace.steps.map((s) => ({
    step: s.step,
    phase: (s.phase === 'SYNTH'
      ? 'SYNTHESIZE'
      : s.phase === 'GUARD'
        ? 'HALT'
        : s.phase) as HarnessStepEvent['phase'],
    status: (s.status === 'blocked' ? 'warn' : s.status) as HarnessStepEvent['status'],
    tokens: s.tokens,
    latencyMs: s.latencyMs,
    message: s.summary,
    detail: JSON.stringify(s.payload),
  }));
}

function HarnessWorkbench({ locale }: { locale: Locale }) {
  const [mode, setMode] = React.useState<HarnessMode>('measured_compound');
  const [maxSteps, setMaxSteps] = React.useState(5);
  const [strictSchema, setStrictSchema] = React.useState(true);
  const [autoRetry, setAutoRetry] = React.useState(true);
  const [visibleCount, setVisibleCount] = React.useState(1);

  const sequence = React.useMemo(() => {
    if (mode === 'measured_compound') {
      return mapArtifactTraceToEvents(exp002Artifact.featuredTrace);
    }
    if (mode === 'measured_loop') {
      return mapArtifactTraceToEvents(exp002Artifact.loopTrapTrace);
    }
    return buildHarnessSequence(maxSteps, strictSchema, autoRetry);
  }, [mode, maxSteps, strictSchema, autoRetry]);

  React.useEffect(() => {
    setVisibleCount(sequence.length);
  }, [mode, maxSteps, strictSchema, autoRetry, sequence.length]);

  const shown = sequence.slice(0, visibleCount);
  const totalTokens =
    mode === 'measured_compound' && visibleCount === sequence.length
      ? exp002Artifact.featuredTrace.totalTokens
      : mode === 'measured_loop' && visibleCount === sequence.length
        ? exp002Artifact.loopTrapTrace.totalTokens
        : shown.reduce((acc, s) => acc + s.tokens, 0);
  const totalLatency =
    mode === 'measured_compound' && visibleCount === sequence.length
      ? exp002Artifact.featuredTrace.totalLatencyMs
      : mode === 'measured_loop' && visibleCount === sequence.length
        ? exp002Artifact.loopTrapTrace.totalLatencyMs
        : shown.reduce((acc, s) => acc + s.latencyMs, 0);
  const estCost = (totalTokens / 1_000_000) * 0.6;
  const lastEvent = shown[shown.length - 1];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-4">
        <div className="zav-card rounded-[12px] p-4 space-y-4">
          <div className="border-b border-[#E2E7EE] pb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
            {locale === 'id' ? 'SUMBER TRACE & KEBIJAKAN' : 'TRACE SOURCE & POLICY'}
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setMode('measured_compound')}
              className={cn(
                'flex w-full items-center justify-between rounded-[8px] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                mode === 'measured_compound'
                  ? 'border-[#007F99] bg-[#E6F5F8] text-[#007F99]'
                  : 'border-[#E2E7EE] bg-white text-[#2D333B] hover:bg-[#F6F8FA]'
              )}
            >
              <span>Measured Replay · TASK-14 (429 + Drift)</span>
              <Badge variant="pass">REAL</Badge>
            </button>
            <button
              type="button"
              onClick={() => setMode('measured_loop')}
              className={cn(
                'flex w-full items-center justify-between rounded-[8px] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                mode === 'measured_loop'
                  ? 'border-[#007F99] bg-[#E6F5F8] text-[#007F99]'
                  : 'border-[#E2E7EE] bg-white text-[#2D333B] hover:bg-[#F6F8FA]'
              )}
            >
              <span>Measured Replay · TASK-15 (Loop Guard)</span>
              <Badge variant="pass">REAL</Badge>
            </button>
            <button
              type="button"
              onClick={() => setMode('simulator')}
              className={cn(
                'flex w-full items-center justify-between rounded-[8px] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                mode === 'simulator'
                  ? 'border-[#007F99] bg-[#E6F5F8] text-[#007F99]'
                  : 'border-[#E2E7EE] bg-white text-[#2D333B] hover:bg-[#F6F8FA]'
              )}
            >
              <span>{locale === 'id' ? 'Simulator Toggle Interaktif' : 'Interactive Policy Simulator'}</span>
              <Badge variant="mono">SIM</Badge>
            </button>
          </div>

          {mode === 'simulator' ? (
            <>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="harness-steps" className="font-medium text-[#2D333B]">
                Max Step Ceiling
              </label>
              <span className="font-mono text-xs font-bold text-[#007F99] zav-tabular">
                {maxSteps} steps
              </span>
            </div>
            <input
              id="harness-steps"
              type="range"
              min={2}
              max={6}
              step={1}
              value={maxSteps}
              onChange={(e) => setMaxSteps(Number(e.target.value))}
              className="zav-slider mt-1"
            />
          </div>

          <label className="flex items-start justify-between gap-3 rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-[#111315]">
                Strict Zod Schema Guard
              </div>
              <div className="mt-0.5 text-[11px] text-[#525B66]">
                {locale === 'id'
                  ? 'Validasi argumen tool + kirim koreksi bertipe sebelum eksekusi.'
                  : 'Validate tool args + return typed correction hints pre-flight.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={strictSchema}
              onChange={(e) => setStrictSchema(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#007F99]"
            />
          </label>

          <label className="flex items-start justify-between gap-3 rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-[#111315]">
                Bounded Auto-Retry (1x)
              </div>
              <div className="mt-0.5 text-[11px] text-[#525B66]">
                {locale === 'id'
                  ? 'Pulihkan timeout transient dengan backoff 400ms & idempotency key.'
                  : 'Recover transient API timeouts with 400ms backoff & idempotency key.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoRetry}
              onChange={(e) => setAutoRetry(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#007F99]"
            />
          </label>
            </>
          ) : (
            <div className="rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-3 text-[11.5px] leading-relaxed text-[#525B66]">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0F7B55]">
                ARTIFACT · {exp002Artifact.runId}
              </div>
              <p className="mt-1 text-[#2D333B]">
                {mode === 'measured_compound'
                  ? exp002Artifact.featuredTrace.prompt
                  : exp002Artifact.loopTrapTrace.prompt}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              onClick={() =>
                setVisibleCount((c) => Math.min(sequence.length, c + 1))
              }
              disabled={visibleCount >= sequence.length}
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'id' ? 'Langkah Berikut' : 'Step Next'}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setVisibleCount(sequence.length)}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'id' ? 'Jalankan Semua' : 'Run All'}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setVisibleCount(1)}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-8">
        <div className="zav-card grid grid-cols-3 divide-x divide-[#E2E7EE] rounded-[12px] overflow-hidden">
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Final Verdict
            </div>
            <div className="mt-1">
              {lastEvent?.phase === 'SYNTHESIZE' ? (
                <Badge variant="pass">COMPLETED</Badge>
              ) : lastEvent?.status === 'fail' ? (
                <Badge variant="fail">FAILED</Badge>
              ) : (
                <Badge variant="warn">BOUNDED / IN PROGRESS</Badge>
              )}
            </div>
          </div>
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Tokens / Cost
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-[#111315] zav-tabular">
              {totalTokens.toLocaleString()} tok · ${estCost.toFixed(4)}
            </div>
          </div>
          <div className="p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Wall Latency
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-[#007F99] zav-tabular">
              {totalLatency.toLocaleString()} ms
            </div>
          </div>
        </div>

        <div className="zav-card overflow-hidden rounded-[12px]">
          <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
              EXECUTION TRACE LEDGER ({shown.length}/{sequence.length})
            </span>
            <span className="font-mono text-[11px] text-[#525B66]">
              {mode === 'measured_compound'
                ? `artifact=${exp002Artifact.runId} · TASK-14`
                : mode === 'measured_loop'
                  ? `artifact=${exp002Artifact.runId} · TASK-15`
                  : 'fault_injection=BAD_ARG + TIMEOUT'}
            </span>
          </div>

          <div className="divide-y divide-[#E2E7EE]">
            {shown.map((ev, idx) => (
              <div key={`${ev.step}-${ev.phase}-${idx}`} className="flex items-start justify-between gap-4 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[#E2E7EE] bg-[#F6F8FA] font-mono text-[11px] font-bold text-[#111315]">
                    {ev.step}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#111315]">
                        {ev.phase}
                      </span>
                      <Badge
                        variant={
                          ev.status === 'pass'
                            ? 'pass'
                            : ev.status === 'warn'
                              ? 'warn'
                              : 'fail'
                        }
                      >
                        {ev.status.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#111315]">{ev.message}</p>
                    <p className="mt-0.5 break-all font-mono text-[11px] text-[#525B66]">{ev.detail}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono text-[11px] text-[#525B66] zav-tabular">
                  <div className="font-semibold text-[#111315]">{ev.latencyMs}ms</div>
                  <div>{ev.tokens} tok</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   3. LLM EVAL GATE & COST MATRIX
   -------------------------------------------------------------------------- */

const EVAL_CANDIDATES = exp003Artifact.variants.map((v) => ({
  name: v.label,
  faithfulness: Number((v.faithfulnessRate * 100).toFixed(1)),
  schemaValid: Number((v.schemaValidRate * 100).toFixed(1)),
  p95Ms: v.p95LatencyMs,
  costPer1k: Number(v.estCostPer1k.replace('$', '')),
}));

function EvalGateWorkbench({ locale }: { locale: Locale }) {
  const [minFaithfulness, setMinFaithfulness] = React.useState(90);
  const [maxLatency, setMaxLatency] = React.useState(1000);
  const [maxCost, setMaxCost] = React.useState(2.0);
  const [dailyVolumeK, setDailyVolumeK] = React.useState(10);

  return (
    <div className="space-y-5">
      {/* Measured Judge Calibration Panel */}
      <div className="zav-card overflow-hidden rounded-[12px]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
            {locale === 'id'
              ? `KALIBRASI JUDGE TERUKUR (${exp003Artifact.dataset.calibrationCases} LABEL MANUSIA)`
              : `MEASURED JUDGE CALIBRATION (${exp003Artifact.dataset.calibrationCases} HUMAN LABELS)`}
          </span>
          <Badge variant="pass">ARTIFACT · {exp003Artifact.runId}</Badge>
        </div>
        <div className="grid grid-cols-1 gap-px bg-[#E2E7EE] md:grid-cols-2">
          {exp003Artifact.judgeCalibration.map((j) => (
            <div key={j.judgeId} className="bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#111315]">{j.label}</div>
                <Badge variant={j.gateStatus === 'pass' ? 'pass' : 'fail'}>
                  κ = {j.cohensKappa.toFixed(3)} · {j.gateStatus.toUpperCase()}
                </Badge>
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-[#525B66]">{j.model}</div>
              <div className="mt-3 grid grid-cols-4 gap-2 rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-2.5 text-center font-mono text-[11px]">
                <div>
                  <div className="text-[9.5px] text-[#525B66]">TP</div>
                  <div className="font-bold text-[#0F7B55]">{j.confusionMatrix.tpFaithful}</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#525B66]">TN</div>
                  <div className="font-bold text-[#0F7B55]">{j.confusionMatrix.tnHallucinated}</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#525B66]">FP</div>
                  <div className="font-bold text-[#B91C1C]">{j.confusionMatrix.fpFalseFaithful}</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#525B66]">FN</div>
                  <div className="font-bold text-[#B45309]">{j.confusionMatrix.fnFalseHallucinated}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="zav-card grid grid-cols-1 gap-5 rounded-[12px] p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex justify-between text-xs">
            <label htmlFor="eval-faith" className="font-medium text-[#2D333B]">
              Min Faithfulness
            </label>
            <span className="font-mono font-bold text-[#007F99] zav-tabular">
              {minFaithfulness}%
            </span>
          </div>
          <input
            id="eval-faith"
            type="range"
            min={75}
            max={98}
            step={1}
            value={minFaithfulness}
            onChange={(e) => setMinFaithfulness(Number(e.target.value))}
            className="zav-slider mt-1.5"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs">
            <label htmlFor="eval-lat" className="font-medium text-[#2D333B]">
              Max p95 Latency
            </label>
            <span className="font-mono font-bold text-[#111315] zav-tabular">
              {maxLatency} ms
            </span>
          </div>
          <input
            id="eval-lat"
            type="range"
            min={600}
            max={2500}
            step={50}
            value={maxLatency}
            onChange={(e) => setMaxLatency(Number(e.target.value))}
            className="zav-slider mt-1.5"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs">
            <label htmlFor="eval-cost" className="font-medium text-[#2D333B]">
              Max Cost / 1k Req
            </label>
            <span className="font-mono font-bold text-[#111315] zav-tabular">
              ${maxCost.toFixed(2)}
            </span>
          </div>
          <input
            id="eval-cost"
            type="range"
            min={0.5}
            max={8}
            step={0.25}
            value={maxCost}
            onChange={(e) => setMaxCost(Number(e.target.value))}
            className="zav-slider mt-1.5"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs">
            <label htmlFor="eval-vol" className="font-medium text-[#2D333B]">
              {locale === 'id' ? 'Volume Harian' : 'Daily Volume'}
            </label>
            <span className="font-mono font-bold text-[#111315] zav-tabular">
              {dailyVolumeK}k req/day
            </span>
          </div>
          <input
            id="eval-vol"
            type="range"
            min={1}
            max={100}
            step={1}
            value={dailyVolumeK}
            onChange={(e) => setDailyVolumeK(Number(e.target.value))}
            className="zav-slider mt-1.5"
          />
        </div>
      </div>

      <div className="zav-card overflow-x-auto rounded-[12px]">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E7EE] bg-[#F6F8FA] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#525B66]">
              <th className="px-4 py-3 font-semibold">Candidate Configuration</th>
              <th className="px-4 py-3 font-semibold">Faithfulness</th>
              <th className="px-4 py-3 font-semibold">Schema Valid</th>
              <th className="px-4 py-3 font-semibold">p95 Latency</th>
              <th className="px-4 py-3 font-semibold">Cost / 1k</th>
              <th className="px-4 py-3 font-semibold">Est. Monthly</th>
              <th className="px-4 py-3 font-semibold text-right">CI Release Gate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7EE] bg-white">
            {EVAL_CANDIDATES.map((row) => {
              const passFaith = row.faithfulness >= minFaithfulness;
              const passLat = row.p95Ms <= maxLatency;
              const passCost = row.costPer1k <= maxCost;
              const allPass = passFaith && passLat && passCost;
              const monthlyUsd = row.costPer1k * dailyVolumeK * 30;

              return (
                <tr key={row.name} className={cn(allPass && 'bg-[#E6F5F8]/35')}>
                  <td className="px-4 py-3.5 font-semibold text-[#111315]">
                    {row.name}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3.5 font-mono font-semibold zav-tabular',
                      passFaith ? 'text-[#0F7B55]' : 'text-[#B91C1C]'
                    )}
                  >
                    {row.faithfulness.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[#111315] zav-tabular">
                    {row.schemaValid.toFixed(1)}%
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3.5 font-mono zav-tabular',
                      passLat ? 'text-[#111315]' : 'text-[#B91C1C] font-semibold'
                    )}
                  >
                    {row.p95Ms} ms
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3.5 font-mono zav-tabular',
                      passCost ? 'text-[#111315]' : 'text-[#B91C1C] font-semibold'
                    )}
                  >
                    ${row.costPer1k.toFixed(2)}
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-[#111315] zav-tabular">
                    ${Math.round(monthlyUsd).toLocaleString()}/mo
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {allPass ? (
                      <Badge variant="pass">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        PASS
                      </Badge>
                    ) : (
                      <Badge variant="fail">
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                        BLOCKED
                      </Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   MAIN TABBED WORKBENCH CONTAINER
   -------------------------------------------------------------------------- */

export function LabWorkbench({ locale }: LabWorkbenchProps) {
  const [tab, setTab] = React.useState<WorkbenchTab>('rag');

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab') as WorkbenchTab | null;
    if (t === 'rag' || t === 'harness' || t === 'evals') {
      setTab(t);
    }
  }, []);

  const tabs: { id: WorkbenchTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'rag',
      label: '01 · RAG Chunker & Hybrid RRF',
      icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'harness',
      label: '02 · Agent Harness Loop',
      icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'evals',
      label: '03 · Eval Release Gate',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Interactive AI Workbench Modules"
        className="flex flex-wrap gap-2 border-b border-[#E2E7EE] pb-4"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer',
                active
                  ? 'border-[#007F99] bg-[#007F99] text-white'
                  : 'border-[#E2E7EE] bg-white text-[#525B66] hover:border-[#111315] hover:text-[#111315]'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'rag' && <RagWorkbench locale={locale} />}
      {tab === 'harness' && <HarnessWorkbench locale={locale} />}
      {tab === 'evals' && <EvalGateWorkbench locale={locale} />}
    </div>
  );
}
