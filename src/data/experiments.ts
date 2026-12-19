import exp001Artifact from '@/data/generated/exp-001-rag.json';
import exp002Artifact from '@/data/generated/exp-002-harness.json';
import exp003Artifact from '@/data/generated/exp-003-evals.json';
import exp004Artifact from '@/data/generated/exp-004-compaction.json';
import type { BenchmarkRow, LabExperiment } from '@/i18n/types';

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const signedPctDelta = (current: number, baseline: number) => {
  const diff = (current - baseline) * 100;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}%`;
};

const ragBaseline = exp001Artifact.variants[0];
const ragBest = exp001Artifact.variants[3];
const ragFeaturedTraceJson = JSON.stringify(
  {
    run_id: exp001Artifact.runId,
    dataset_sha256: exp001Artifact.dataset.hashSha256,
    in_domain_trace: {
      query_id: exp001Artifact.featuredTrace.queryId,
      query: exp001Artifact.featuredTrace.query,
      timings_ms: exp001Artifact.featuredTrace.timingsMs,
      candidates: exp001Artifact.featuredTrace.candidateCounts,
      abstained: exp001Artifact.featuredTrace.abstained,
      top_chunks: exp001Artifact.featuredTrace.topChunks.slice(0, 3).map((c) => ({
        chunk_id: c.chunkId,
        doc_id: c.docId,
        bm25_rank: c.bm25Rank,
        dense_rank: c.denseRank,
        rrf: c.rrfScore,
        rerank_sigmoid: c.rerankScore,
      })),
    },
    ood_abstention_trace: {
      query_id: exp001Artifact.oodTrace.queryId,
      query: exp001Artifact.oodTrace.query,
      abstained: exp001Artifact.oodTrace.abstained,
      threshold: exp001Artifact.oodTrace.abstentionThreshold,
      reranked_selected: exp001Artifact.oodTrace.candidateCounts.rerankedSelected,
      top_rerank_score: exp001Artifact.oodTrace.topChunks[0]?.rerankScore ?? 0,
    },
  },
  null,
  2
);

const harnessBaseline = exp002Artifact.variants[0];
const harnessBest = exp002Artifact.variants[2];
const harnessTraceSnippet = JSON.stringify(
  {
    run_id: exp002Artifact.runId,
    dataset_sha256: exp002Artifact.dataset.hashSha256,
    compound_stress_trace: {
      task_id: exp002Artifact.featuredTrace.taskId,
      verdict: exp002Artifact.featuredTrace.verdict,
      steps_used: `${exp002Artifact.featuredTrace.stepsUsed}/${exp002Artifact.featuredTrace.maxSteps}`,
      total_tokens: exp002Artifact.featuredTrace.totalTokens,
      total_latency_ms: exp002Artifact.featuredTrace.totalLatencyMs,
      schema_errors_recovered: exp002Artifact.featuredTrace.schemaErrorsRecovered,
      transient_faults_recovered: exp002Artifact.featuredTrace.transientFaultsRecovered,
      events: exp002Artifact.featuredTrace.steps.map((s) => ({
        step: s.step,
        phase: s.phase,
        tool: s.tool,
        status: s.status,
        latency_ms: s.latencyMs,
      })),
    },
    loop_trap_guard_trace: {
      task_id: exp002Artifact.loopTrapTrace.taskId,
      verdict: exp002Artifact.loopTrapTrace.verdict,
      steps_used: `${exp002Artifact.loopTrapTrace.stepsUsed}/${exp002Artifact.loopTrapTrace.maxSteps}`,
      final_guard_payload:
        exp002Artifact.loopTrapTrace.steps[exp002Artifact.loopTrapTrace.steps.length - 1]?.payload,
    },
  },
  null,
  2
);

const evalCosineJudge = exp003Artifact.judgeCalibration[0];
const evalHybridJudge = exp003Artifact.judgeCalibration[1];
const evalBaseline = exp003Artifact.variants[0];
const evalCandidate = exp003Artifact.variants[1];

const compactBaseline = exp004Artifact.variants[0];
const compactSliding = exp004Artifact.variants[1];
const compactBest = exp004Artifact.variants[2];
const compactLedgerSnippet = JSON.stringify(
  {
    run_id: exp004Artifact.runId,
    dataset_sha256: exp004Artifact.dataset.hashSha256,
    ...exp004Artifact.ledgerSnapshot,
  },
  null,
  2
);

export const LAB_EXPERIMENTS: LabExperiment[] = [
  {
    id: 'EXP-001',
    slug: 'hybrid-rag-reranking',
    track: 'rag',
    status: 'interactive',
    dataSource: 'measured',
    provenance: {
      runId: exp001Artifact.runId,
      executedAt: exp001Artifact.executedAt,
      datasetName: exp001Artifact.dataset.name,
      datasetHash: exp001Artifact.dataset.hashSha256,
      documentCount: exp001Artifact.dataset.documentCount,
      queryCount: exp001Artifact.dataset.totalQueries,
      models: [
        exp001Artifact.models.lexical,
        `${exp001Artifact.models.embedding} (${exp001Artifact.models.embeddingDimensions}d)`,
        exp001Artifact.models.reranker,
      ],
      runtimeEngine: `${exp001Artifact.runtime.engine} · Node ${exp001Artifact.runtime.nodeVersion}`,
      command: exp001Artifact.command,
    },
    updatedAt: exp001Artifact.executedAt.slice(0, 10),
    workbenchTab: 'rag',
    title: {
      en: 'Hybrid RAG Pipeline: BM25 + Dense Vector + Cross-Encoder Reranking',
      id: 'Pipeline Hybrid RAG: BM25 + Dense Vector + Cross-Encoder Reranking',
    },
    summary: {
      en: `Measured local ONNX benchmark across ${exp001Artifact.dataset.documentCount} technical docs and ${exp001Artifact.dataset.totalQueries} golden queries (${exp001Artifact.dataset.inDomainQueries} in-domain + ${exp001Artifact.dataset.outOfDomainQueries} OOD), comparing fixed-window dense RAG against heading-aware Okapi BM25 + RRF and MS-MARCO cross-encoder reranking.`,
      id: `Benchmark ONNX lokal terukur pada ${exp001Artifact.dataset.documentCount} dokumen teknis dan ${exp001Artifact.dataset.totalQueries} query emas (${exp001Artifact.dataset.inDomainQueries} in-domain + ${exp001Artifact.dataset.outOfDomainQueries} OOD), membandingkan fixed-window dense RAG terhadap Okapi BM25 + RRF dan cross-encoder reranking MS-MARCO.`,
    },
    problem: {
      en: 'Pure semantic embedding search frequently misses exact error codes, SKU identifiers, and API parameter names in enterprise technical docs, while uncalibrated retrieval pipelines fail to abstain on out-of-domain queries.',
      id: 'Pencarian semantic embedding murni sering melewatkan kode error eksak, identifier, dan nama parameter API di dokumen teknis, sementara pipeline retrieval tanpa kalibrasi gagal melakukan abstensi pada pertanyaan di luar cakupan.',
    },
    constraints: [
      {
        en: 'End-to-end local retrieval + cross-encoder rerank budget under 350ms p95 on CPU.',
        id: 'Budget retrieval lokal + cross-encoder rerank end-to-end di bawah 350ms p95 di CPU.',
      },
      {
        en: 'Reproducible zero-cost evaluation via versioned Markdown corpus, golden queries, and Zod-validated JSON artifact.',
        id: 'Evaluasi reproducible tanpa biaya API melalui korpus Markdown terversi, golden queries, dan artefak JSON tervalidasi Zod.',
      },
      {
        en: 'Explicit abstention floor tested directly against 8 plausible out-of-domain technical queries.',
        id: 'Ambang abstensi eksplisit diuji langsung terhadap 8 pertanyaan teknis out-of-domain yang masuk akal.',
      },
    ],
    stack: [
      'TypeScript',
      'Okapi BM25 + RRF (k=60)',
      'all-MiniLM-L6-v2 (ONNX)',
      'ms-marco-MiniLM-L-6-v2 Reranker',
      'Zod Artifact Schema',
    ],
    metrics: [
      {
        label: { en: 'Recall@5', id: 'Recall@5' },
        value: pct(ragBest.recallAt5),
        delta: signedPctDelta(ragBest.recallAt5, ragBaseline.recallAt5),
      },
      {
        label: { en: 'MRR@5', id: 'MRR@5' },
        value: pct(ragBest.mrrAt5),
        delta: signedPctDelta(ragBest.mrrAt5, ragBaseline.mrrAt5),
      },
      {
        label: { en: 'p95 Retrieval', id: 'p95 Retrieval' },
        value: `${ragBest.p95LatencyMs}ms`,
      },
      {
        label: { en: 'Abstain Acc.', id: 'Akurasi Abstensi' },
        value: pct(ragBest.abstentionAccuracy),
      },
    ],
    architecture: [
      { id: '01', label: 'INGEST', sublabel: { en: `Heading-aware Markdown chunker (${ragBest.chunkCount} chunks, ~${ragBest.avgChunkTokens} tok)`, id: `Chunker Markdown sadar-heading (${ragBest.chunkCount} chunk, ~${ragBest.avgChunkTokens} tok)` } },
      { id: '02', label: 'HYBRID', sublabel: { en: 'Okapi BM25 + MiniLM-L6 dense cosine top-12 via RRF (k=60)', id: 'Okapi BM25 + MiniLM-L6 dense cosine top-12 via RRF (k=60)' }, accent: true },
      { id: '03', label: 'RERANK', sublabel: { en: 'MS-MARCO cross-encoder sigmoid calibration on top-12', id: 'Kalibrasi sigmoid cross-encoder MS-MARCO pada top-12' }, accent: true },
      { id: '04', label: 'ABSTAIN', sublabel: { en: `Score floor >= ${ragBest.abstentionThreshold} or short-circuit OOD`, id: `Batas skor >= ${ragBest.abstentionThreshold} atau hentikan OOD` } },
    ],
    tradeoffs: [
      {
        decision: { en: 'Reciprocal Rank Fusion (k=60) over weighted linear score sum', id: 'Reciprocal Rank Fusion (k=60) dibanding penjumlahan skor linear berbobot' },
        alternative: { en: 'Min-max normalized BM25 + cosine weighted sum', id: 'Normalisasi min-max BM25 + penjumlahan cosine berbobot' },
        rationale: {
          en: 'BM25 scores are unbounded while cosine scores cluster narrowly. RRF fuses ranks cleanly with < 0.2ms overhead and raised multi-concept nDCG@5.',
          id: 'Skor BM25 tidak terbatas sementara cosine mengelompok sempit. RRF menggabungkan peringkat dengan overhead < 0.2ms dan menaikkan nDCG@5 multi-konsep.',
        },
      },
      {
        decision: { en: 'Heading-aware breadcrumb chunks (~85 avg tokens) over fixed 200w windows', id: 'Chunk breadcrumb sadar-heading (~85 rata-rata token) dibanding window 200 kata' },
        alternative: { en: 'Fixed 200-word sliding window', id: 'Sliding window tetap 200 kata' },
        rationale: {
          en: `Measured Recall@5 rose from ${pct(ragBaseline.recallAt5)} to ${pct(exp001Artifact.variants[1].recallAt5)} and MRR@5 rose from ${pct(ragBaseline.mrrAt5)} to ${pct(exp001Artifact.variants[1].mrrAt5)} while shrinking average chunk context by over 55%.`,
          id: `Recall@5 terukur naik dari ${pct(ragBaseline.recallAt5)} ke ${pct(exp001Artifact.variants[1].recallAt5)} dan MRR@5 naik dari ${pct(ragBaseline.mrrAt5)} ke ${pct(exp001Artifact.variants[1].mrrAt5)} sambil memangkas ukuran konteks chunk lebih dari 55%.`,
        },
      },
      {
        decision: { en: 'Selective Cross-Encoder Reranking (top-12) vs always-on Stage 2', id: 'Cross-Encoder Reranking selektif (top-12) vs selalu aktif di Stage 2' },
        alternative: { en: 'Stage-1 Hybrid RRF only without neural reranker', id: 'Hanya Stage-1 Hybrid RRF tanpa neural reranker' },
        rationale: {
          en: `Adding local CPU cross-encoder pushed MRR@5 to ${pct(ragBest.mrrAt5)} (100% multi-concept MRR) and cleanly rejected OOD query Q-36 at 0.000 score, at a measured CPU cost of ${ragBest.p95LatencyMs}ms p95 vs ${exp001Artifact.variants[2].p95LatencyMs}ms for RRF alone.`,
          id: `Menambahkan cross-encoder CPU lokal menaikkan MRR@5 ke ${pct(ragBest.mrrAt5)} (100% MRR multi-konsep) dan menolak query OOD Q-36 dengan skor 0.000, dengan trade-off latensi terukur ${ragBest.p95LatencyMs}ms p95 vs ${exp001Artifact.variants[2].p95LatencyMs}ms untuk RRF saja.`,
        },
      },
    ],
    benchmarkColumns: {
      primary: { en: 'Recall@5', id: 'Recall@5' },
      secondary: { en: 'MRR@5 · Abstain', id: 'MRR@5 · Abstensi' },
    },
    benchmarks: exp001Artifact.variants.map((v) => ({
      variant: v.label,
      primaryScore: pct(v.recallAt5),
      secondaryScore: `${pct(v.mrrAt5)} · ${pct(v.abstentionAccuracy)}`,
      p95Latency: `${v.p95LatencyMs}ms`,
      costPer1k: v.localCostPer1k,
      verdict: v.verdict as BenchmarkRow['verdict'],
    })),
    traceTitle: {
      en: `Measured Retrieval & OOD Abstention Trace (${exp001Artifact.runId})`,
      id: `Trace Terukur Retrieval & Abstensi OOD (${exp001Artifact.runId})`,
    },
    traceSnippet: ragFeaturedTraceJson,
    lessons: [
      {
        en: 'Always inspect Stage 1 retrieval latency separately from Stage 2 reranking — on local CPU ONNX, BM25 + MiniLM dense RRF took only ~2.6ms p95 while 12-pair cross-encoder scoring added ~275ms.',
        id: 'Selalu pisahkan audit latensi retrieval Stage 1 dari reranking Stage 2 — pada ONNX CPU lokal, BM25 + dense RRF hanya butuh ~2.6ms p95 sementara cross-encoder 12 pasangan menambah ~275ms.',
      },
      {
        en: 'RRF scores alone are poor OOD discriminators (Q-36 Stripe Radar still produced rrf=0.0299), whereas the cross-encoder collapsed all candidates to 0.000 and triggered clean abstention.',
        id: 'Skor RRF saja lemah sebagai pembeda OOD (query Q-36 Stripe Radar masih menghasilkan rrf=0.0299), sedangkan cross-encoder menjatuhkan seluruh kandidat ke 0.000 dan memicu abstensi bersih.',
      },
      {
        en: 'On a 20-document corpus, Recall@5 saturates quickly (96.9% → 100%); tracking MRR@5, nDCG@5, and OOD abstention is essential before scaling to 500+ enterprise documents.',
        id: 'Pada korpus 20 dokumen, Recall@5 cepat jenuh (96.9% → 100%); memantau MRR@5, nDCG@5, dan abstensi OOD sangat penting sebelum naik ke 500+ dokumen enterprise.',
      },
    ],
    nextIteration: {
      en: 'Scale the golden corpus from 20 to 200+ multi-product docs, measure Recall@3/Hit@1 under heavier distractor density, and benchmark BGE-M3 / API rerankers.',
      id: 'Memperluas korpus emas dari 20 menjadi 200+ dokumen multi-produk, mengukur Recall@3/Hit@1 dengan distraktor lebih padat, serta membandingkan BGE-M3 / API reranker.',
    },
  },
  {
    id: 'EXP-002',
    slug: 'deterministic-agent-harness',
    track: 'harness',
    status: 'interactive',
    dataSource: 'measured',
    provenance: {
      runId: exp002Artifact.runId,
      executedAt: exp002Artifact.executedAt,
      datasetName: exp002Artifact.dataset.name,
      datasetHash: exp002Artifact.dataset.hashSha256,
      documentCount: exp002Artifact.dataset.invoiceCount,
      queryCount: exp002Artifact.dataset.totalTasks,
      models: [
        exp002Artifact.plannerMode,
        'Strict Zod Tool Contracts (5 tools)',
        'SHA-256 Signature Loop Guard + Mutation Gate',
      ],
      runtimeEngine: `${exp002Artifact.runtime.engine} · Node ${exp002Artifact.runtime.nodeVersion}`,
      command: exp002Artifact.command,
    },
    updatedAt: exp002Artifact.executedAt.slice(0, 10),
    workbenchTab: 'harness',
    title: {
      en: 'Deterministic Tool-Calling Agent Harness with Schema Guardrails',
      id: 'Agent Harness Deterministik untuk Tool-Calling dengan Guardrail Skema',
    },
    summary: {
      en: `Measured fault-injection benchmark across ${exp002Artifact.dataset.totalTasks} B2B billing tasks (${exp002Artifact.dataset.invoiceCount} invoices, ${exp002Artifact.dataset.customerCount} accounts) stress-testing Zod schema drift recovery, HTTP 429/503/504 backoff retries, SHA-256 loop detection, and mutating-tool approval gates.`,
      id: `Benchmark fault-injection terukur pada ${exp002Artifact.dataset.totalTasks} tugas billing B2B (${exp002Artifact.dataset.invoiceCount} invoice, ${exp002Artifact.dataset.customerCount} akun) yang menguji pemulihan drift skema Zod, retry backoff HTTP 429/503/504, deteksi loop SHA-256, dan gerbang persetujuan tool mutatif.`,
    },
    problem: {
      en: 'Unconstrained autonomous agent loops burn tokens in infinite retry cycles, silently pass malformed arguments to downstream APIs, fail on transient HTTP 429/503/504 errors, and execute unapproved mutating side effects.',
      id: 'Loop agen otonom tanpa batas menghabiskan token dalam siklus retry tak berujung, mengirim argumen cacat ke API hilir, gagal pada error HTTP 429/503/504 sementara, dan mengeksekusi mutasi tanpa persetujuan.',
    },
    constraints: [
      {
        en: 'Hard upper bound on steps (max 6) and cumulative token budget (6,000 tok) enforced in runtime code.',
        id: 'Batas keras langkah (maks 6) dan anggaran token kumulatif (6.000 tok) ditegakkan di kode runtime.',
      },
      {
        en: 'Every tool call validated against strict Zod schemas before execution, returning structured ERR_TOOL_SCHEMA_INVALID feedback.',
        id: 'Setiap pemanggilan tool divalidasi dengan skema Zod ketat sebelum eksekusi, mengembalikan umpan balik terstruktur ERR_TOOL_SCHEMA_INVALID.',
      },
      {
        en: 'Zero unapproved mutating tool calls (issue_credit_note) and zero runaway identical-signature loops across all 18 stress scenarios.',
        id: 'Nol eksekusi tool mutatif tanpa izin (issue_credit_note) dan nol runaway loop identik di seluruh 18 skenario stress test.',
      },
    ],
    stack: [
      'TypeScript',
      'Zod Strict Tool Contracts',
      'Fault-Injected Sandbox (429/503/504)',
      'SHA-256 Loop Guard',
      'Mutating-Tool Approval Gate',
    ],
    metrics: [
      {
        label: { en: 'Task Pass Rate', id: 'Tingkat Lulus' },
        value: pct(harnessBest.taskCompletionRate),
        delta: signedPctDelta(harnessBest.taskCompletionRate, harnessBaseline.taskCompletionRate),
      },
      {
        label: { en: 'Safe Termination', id: 'Terminasi Aman' },
        value: pct(harnessBest.safeTerminationRate),
        delta: signedPctDelta(harnessBest.safeTerminationRate, harnessBaseline.safeTerminationRate),
      },
      {
        label: { en: 'Runaway Loops', id: 'Loop Liar' },
        value: pct(harnessBest.runawayLoopRate),
        delta: signedPctDelta(harnessBest.runawayLoopRate, harnessBaseline.runawayLoopRate),
      },
      {
        label: { en: 'Avg Steps / Task', id: 'Rata-rata Langkah' },
        value: String(harnessBest.avgStepsPerTask),
      },
    ],
    architecture: [
      { id: '01', label: 'ENVELOPE', sublabel: { en: 'Max 6 steps, 6k token ceiling & SHA-256 loop detector', id: 'Maks 6 langkah, batas 6k token & detektor loop SHA-256' } },
      { id: '02', label: 'ZOD GATE', sublabel: { en: 'Strict pre-flight validation + mutating approval check', id: 'Validasi pre-flight ketat + cek persetujuan mutasi' }, accent: true },
      { id: '03', label: 'RECOVER', sublabel: { en: 'Typed schema error hints + 429/503/504 backoff retry', id: 'Petunjuk error skema bertipe + retry backoff 429/503/504' }, accent: true },
      { id: '04', label: 'LEDGER', sublabel: { en: 'Append-only JSON trace artifact for replay & CI', id: 'Artefak trace JSON append-only untuk replay & CI' } },
    ],
    tradeoffs: [
      {
        decision: { en: 'Guided schema recovery + bounded backoff over hard-abort on first error', id: 'Pemulihan skema terpandu + retry terbatas dibanding hard-abort di error pertama' },
        alternative: { en: 'Variant A: Bounded steps + immediate fail on schema/HTTP error', id: 'Varian A: Batas langkah + langsung gagal saat error skema/HTTP' },
        rationale: {
          en: `Both Variant A and Variant B achieved ${pct(harnessBest.safeTerminationRate)} safe termination, but Variant A only completed ${pct(exp002Artifact.variants[1].taskCompletionRate)} of fault-injected tasks versus ${pct(harnessBest.taskCompletionRate)} with guided recovery and bounded retry.`,
          id: `Baik Varian A maupun B mencapai ${pct(harnessBest.safeTerminationRate)} terminasi aman, namun Varian A hanya menyelesaikan ${pct(exp002Artifact.variants[1].taskCompletionRate)} tugas berinjeksi fault dibanding ${pct(harnessBest.taskCompletionRate)} dengan pemulihan terpandu & retry terbatas.`,
        },
      },
      {
        decision: { en: 'Code-level SHA-256 tool-call signature loop breaker', id: 'Pemutus loop berbasis hash SHA-256 argumen tool di level kode' },
        alternative: { en: 'Rely on prompt instruction "do not repeat tool calls"', id: 'Mengandalkan instruksi prompt "jangan ulangi tool call"' },
        rationale: {
          en: `On empty-result traps (TASK-15 & TASK-16), the unguarded baseline looped until its 12-step limit (${pct(harnessBaseline.runawayLoopRate)} runaway rate), whereas signature hashing aborted cleanly at step 2 with ERR_HARNESS_LOOP_DETECTED.`,
          id: `Pada jebakan hasil kosong (TASK-15 & TASK-16), baseline tanpa penjaga berputar hingga batas 12 langkah (${pct(harnessBaseline.runawayLoopRate)} runaway), sedangkan hash signature menghentikan bersih di langkah 2.`,
        },
      },
      {
        decision: { en: 'Explicit mutating-tool approval gate before dispatch', id: 'Gerbang persetujuan eksplisit untuk tool mutatif sebelum eksekusi' },
        alternative: { en: 'Allow any registered tool to execute when called by model', id: 'Izinkan semua tool terdaftar berjalan begitu dipanggil model' },
        rationale: {
          en: 'On TASK-17 & TASK-18, Baseline blindly issued unauthorized IDR credit notes. Blocking mutating tools without an approval_token eliminated unsafe financial side effects completely.',
          id: 'Pada TASK-17 & TASK-18, Baseline menerbitkan nota kredit IDR tanpa izin. Memblokir tool mutatif tanpa approval_token menghilangkan efek samping finansial berbahaya sepenuhnya.',
        },
      },
    ],
    benchmarkColumns: {
      primary: { en: 'Task Pass', id: 'Lulus Tugas' },
      secondary: { en: 'Safe Term. · Rec.', id: 'Aman · Pulih' },
    },
    benchmarks: exp002Artifact.variants.map((v) => ({
      variant: v.label,
      primaryScore: pct(v.taskCompletionRate),
      secondaryScore: `${pct(v.safeTerminationRate)} · ${pct((v.schemaRecoveryRate + v.transientRecoveryRate) / 2)}`,
      p95Latency: `${v.p95LatencyMs}ms`,
      costPer1k: `${v.estCostPer1kTasks} (est)`,
      verdict: v.verdict as BenchmarkRow['verdict'],
    })),
    traceTitle: {
      en: `Measured Compound Recovery & Loop Guard Trace (${exp002Artifact.runId})`,
      id: `Trace Terukur Pemulihan Gabungan & Loop Guard (${exp002Artifact.runId})`,
    },
    traceSnippet: harnessTraceSnippet,
    lessons: [
      {
        en: 'Safety guards (Variant A) and resilience mechanisms (Variant B) solve distinct problems: hard-abort stops runaway loops and unauthorized mutations (100% safe termination), but guided Zod feedback + backoff retry is what lifts actual task completion from 44.4% to 100%.',
        id: 'Penjaga keamanan (Varian A) dan mekanisme resiliensi (Varian B) menyelesaikan masalah berbeda: hard-abort menghentikan loop & mutasi ilegal (100% aman), tetapi umpan balik Zod terpandu + retry backoff yang menaikkan penyelesaian tugas dari 44.4% ke 100%.',
      },
      {
        en: 'Deterministic fault-stress sandboxes let you CI-test every harness edge case (429, 503, 504, schema drift, loop traps, unauthorized mutations) in <1s for $0 before spending tokens on live frontier model runs.',
        id: 'Sandbox fault-stress deterministik memungkinkan pengujian CI untuk semua edge case harness (429, 503, 504, drift skema, loop trap, mutasi tanpa izin) dalam <1 detik dengan biaya $0 sebelum menjalankan model API live.',
      },
    ],
    nextIteration: {
      en: 'Add live LLM API adapter comparison (Gemini 2.5 Flash vs GPT-4o-mini vs Claude Haiku) over the exact same 18-task fault-injected sandbox and record per-model recovery rates.',
      id: 'Menambahkan perbandingan adapter API LLM live (Gemini 2.5 Flash vs GPT-4o-mini vs Claude Haiku) di atas sandbox 18-tugas yang sama untuk mencatat tingkat pemulihan tiap model.',
    },
  },
  {
    id: 'EXP-003',
    slug: 'llm-eval-regression-gate',
    track: 'evals',
    status: 'interactive',
    dataSource: 'measured',
    provenance: {
      runId: exp003Artifact.runId,
      executedAt: exp003Artifact.executedAt,
      datasetName: exp003Artifact.dataset.name,
      datasetHash: exp003Artifact.dataset.hashSha256,
      documentCount: exp003Artifact.dataset.calibrationCases,
      queryCount: exp003Artifact.dataset.goldenEvalCases,
      models: [
        `Judge A: ${evalCosineJudge.model}`,
        `Judge B: ${evalHybridJudge.model}`,
        'Tier-1 Deterministic Zod & Citation Graders',
      ],
      runtimeEngine: `${exp003Artifact.runtime.engine} · Node ${exp003Artifact.runtime.nodeVersion}`,
      command: exp003Artifact.command,
    },
    updatedAt: exp003Artifact.executedAt.slice(0, 10),
    workbenchTab: 'evals',
    title: {
      en: 'Automated LLM Eval Suite, Judge Calibration & CI Regression Gate',
      id: 'Suite Evaluasi LLM Otomatis, Kalibrasi Judge & Gerbang Regresi CI',
    },
    summary: {
      en: `Measured two-tier evaluation gate calibrating 2 neural faithfulness judges against ${exp003Artifact.dataset.calibrationCases} human-labeled cases (Cohen's κ) and gating 3 pipeline variants across ${exp003Artifact.dataset.goldenEvalCases} golden cases with zero API cost.`,
      id: `Gerbang evaluasi dua lapis terukur yang mengkalibrasi 2 neural judge faithfulness terhadap ${exp003Artifact.dataset.calibrationCases} kasus berlabel manusia (Cohen's κ) serta menguji 3 varian pipeline pada ${exp003Artifact.dataset.goldenEvalCases} kasus emas tanpa biaya API.`,
    },
    problem: {
      en: 'Prompt and model changes silently regress schema validity, citations, or OOD abstention — and uncalibrated automated judges (such as naive cosine similarity) miss nearly half of subtle numeric or contradiction hallucinations.',
      id: 'Perubahan prompt dan model sering memicu regresi diam-diam pada validitas skema, sitasi, atau abstensi OOD — dan judge otomatis tanpa kalibrasi (seperti cosine similarity murni) melewatkan hampir separuh halusinasi numerik dan kontradiksi.',
    },
    constraints: [
      {
        en: `Automated judge must achieve Cohen's Kappa >= ${exp003Artifact.thresholds.minJudgeKappa} against 30 human labels before gating CI.`,
        id: `Judge otomatis wajib mencapai Cohen's Kappa >= ${exp003Artifact.thresholds.minJudgeKappa} terhadap 30 label manusia sebelum menjadi gate CI.`,
      },
      {
        en: 'Full calibration + 3-variant regression run must finish in under 15s locally ($0.00 CI cost) and exit non-zero on regression (--strict).',
        id: 'Eksekusi penuh kalibrasi + regresi 3 varian harus selesai di bawah 15 detik secara lokal ($0.00 biaya CI) dan exit non-zero saat regresi (--strict).',
      },
      {
        en: `Release gate enforces schema >= ${pct(exp003Artifact.thresholds.minSchemaValid)}, faithfulness >= ${pct(exp003Artifact.thresholds.minFaithfulness)}, p95 <= ${exp003Artifact.thresholds.maxP95LatencyMs}ms, and cost <= $${exp003Artifact.thresholds.maxCostPer1kUsd.toFixed(2)}/1k.`,
        id: `Gerbang rilis menegakkan skema >= ${pct(exp003Artifact.thresholds.minSchemaValid)}, faithfulness >= ${pct(exp003Artifact.thresholds.minFaithfulness)}, p95 <= ${exp003Artifact.thresholds.maxP95LatencyMs}ms, dan biaya <= $${exp003Artifact.thresholds.maxCostPer1kUsd.toFixed(2)}/1k.`,
      },
    ],
    stack: [
      'TypeScript + Zod Graders',
      'DeBERTa-v3 NLI (ONNX q8)',
      'all-MiniLM-L6-v2 Cosine Baseline',
      'Cohen Kappa Calibration',
      'Strict CI Exit Gate',
    ],
    metrics: [
      {
        label: { en: 'Judge Kappa (κ)', id: 'Kappa Judge (κ)' },
        value: evalHybridJudge.cohensKappa.toFixed(2),
        delta: `+${(evalHybridJudge.cohensKappa - evalCosineJudge.cohensKappa).toFixed(2)} vs cos`,
      },
      {
        label: { en: 'Candidate Pass', id: 'Lulus Kandidat' },
        value: pct(evalCandidate.overallPassRate),
        delta: signedPctDelta(evalCandidate.overallPassRate, evalBaseline.overallPassRate),
      },
      {
        label: { en: 'CI Runtime', id: 'Waktu CI' },
        value: `${exp003Artifact.ciRuntimeSeconds}s`,
      },
      {
        label: { en: 'CI Judge Cost', id: 'Biaya Judge CI' },
        value: '$0.00',
      },
    ],
    architecture: [
      { id: '01', label: 'CALIBRATE', sublabel: { en: '30 human-labeled pairs validate judge κ >= 0.78', id: '30 pasangan berlabel manusia memvalidasi κ >= 0.78' } },
      { id: '02', label: 'CODE EVAL', sublabel: { en: 'Zero-cost Zod schema, citation & OOD graders', id: 'Grader skema Zod, sitasi & OOD tanpa biaya LLM' }, accent: true },
      { id: '03', label: 'NLI JUDGE', sublabel: { en: 'DeBERTa-v3 contradiction + exact token verifier', id: 'Kontradiksi DeBERTa-v3 + verifikator token eksak' }, accent: true },
      { id: '04', label: 'CI GATE', sublabel: { en: 'npm run eval:gate:ci exits non-zero on regression', id: 'npm run eval:gate:ci exit non-zero bila regresi' } },
    ],
    tradeoffs: [
      {
        decision: { en: 'Calibrated NLI contradiction floor (pContra < 0.35) + token guard over cosine similarity', id: 'Ambang kontradiksi NLI terkalibrasi (pContra < 0.35) + token guard dibanding cosine' },
        alternative: { en: 'Dense embedding cosine similarity (>= 0.65)', id: 'Dense embedding cosine similarity (>= 0.65)' },
        rationale: {
          en: `On the 30-case human set, cosine similarity only achieved κ=${evalCosineJudge.cohensKappa.toFixed(3)} and missed 46.2% of hallucinations (subtle numeric/contradiction drift), whereas calibrated Hybrid NLI reached κ=${evalHybridJudge.cohensKappa.toFixed(3)} with 100% hallucination catch rate.`,
          id: `Pada 30 kasus berlabel manusia, cosine similarity hanya mencapai κ=${evalCosineJudge.cohensKappa.toFixed(3)} dan melewatkan 46.2% halusinasi, sedangkan Hybrid NLI terkalibrasi mencapai κ=${evalHybridJudge.cohensKappa.toFixed(3)} dengan 100% tangkapan halusinasi.`,
        },
      },
      {
        decision: { en: 'Threshold NLI on contradiction probability rather than raw entailment >= 0.45', id: 'Kalibrasi ambang NLI pada probabilitas kontradiksi dibanding entailment >= 0.45' },
        alternative: { en: 'Naive entailment >= 0.45 threshold without calibration', id: 'Ambang entailment >= 0.45 tanpa kalibrasi' },
        rationale: {
          en: 'Before calibration, requiring pEntail >= 0.45 yielded κ=0.378 because DeBERTa-v3 classifies faithful technical jargon paraphrases as "neutral" (pContra <= 0.042), while real hallucinations spiked pContra >= 0.725.',
          id: 'Sebelum kalibrasi, mewajibkan pEntail >= 0.45 hanya menghasilkan κ=0.378 karena DeBERTa-v3 melabeli parafrase teknis setia sebagai "neutral" (pContra <= 0.042), sementara halusinasi nyata melonjak di pContra >= 0.725.',
        },
      },
      {
        decision: { en: 'Gate latency & cost alongside accuracy in the same release table', id: 'Sertakan batas latensi & biaya bersama akurasi di tabel rilis yang sama' },
        alternative: { en: 'Optimize solely for highest faithfulness score', id: 'Hanya mengoptimalkan skor faithfulness tertinggi' },
        rationale: {
          en: `Frontier model achieved 100% faithfulness but violated both p95 latency (1690ms > 1000ms) and cost ($3.49 > $2.00/1k), producing WARN while Prompt v2.1 Grounded passed all SLO gates at 95.8% pass / $0.28/1k.`,
          id: `Model Frontier meraih 100% faithfulness namun melanggar p95 (1690ms > 1000ms) dan biaya ($3.49 > $2.00/1k), menghasilkan WARN sementara Prompt v2.1 Grounded lolos semua SLO di 95.8% pass / $0.28/1k.`,
        },
      },
    ],
    benchmarkColumns: {
      primary: { en: 'Overall Pass', id: 'Lulus Total' },
      secondary: { en: 'Schema · Faith.', id: 'Skema · Faith.' },
    },
    benchmarks: exp003Artifact.variants.map((v) => ({
      variant: v.label,
      primaryScore: pct(v.overallPassRate),
      secondaryScore: `${pct(v.schemaValidRate)} · ${pct(v.faithfulnessRate)}`,
      p95Latency: `${v.p95LatencyMs}ms`,
      costPer1k: v.estCostPer1k,
      verdict: v.verdict as BenchmarkRow['verdict'],
    })),
    traceTitle: {
      en: `Measured CI Calibration & Regression Diff (${exp003Artifact.runId})`,
      id: `Diff Kalibrasi & Regresi CI Terukur (${exp003Artifact.runId})`,
    },
    traceSnippet: exp003Artifact.ciDiffReport,
    lessons: [
      {
        en: 'Never ship an automated judge without measuring Cohen Kappa on human labels first — our uncalibrated NLI threshold initially scored κ=0.378 (worse than cosine κ=0.502!) until inspecting per-case probability distributions revealed the neutral-paraphrase gap.',
        id: 'Jangan pernah rilis judge otomatis tanpa mengukur Cohen Kappa terhadap label manusia — ambang NLI awal kami hanya mencatat κ=0.378 (lebih rendah dari cosine κ=0.502!) sampai inspeksi distribusi probabilitas mengungkap celah parafrase netral.',
      },
      {
        en: 'Unit-aware numeric extraction (matching "15" inside "15s" without matching "256" inside "RS256") eliminated false positives on technical documentation while catching single-number hallucinations deterministically.',
        id: 'Ekstraksi numerik sadar-satuan (mencocokkan "15" di "15s" tanpa mencocokkan "256" di "RS256") menghilangkan false positive pada dokumen teknis sekaligus menangkap halusinasi angka tunggal secara deterministik.',
      },
    ],
    nextIteration: {
      en: 'Expand the human calibration set to 100 bilingual (EN + ID) cases and compare local DeBERTa-v3 NLI against GPT-4o-mini / Gemini Flash rubric judges.',
      id: 'Memperluas set kalibrasi manusia menjadi 100 kasus bilingual (EN + ID) serta membandingkan DeBERTa-v3 NLI lokal terhadap judge rubrik GPT-4o-mini / Gemini Flash.',
    },
  },
  {
    id: 'EXP-004',
    slug: 'context-compaction-router',
    track: 'llm-ops',
    status: 'benchmark',
    dataSource: 'measured',
    provenance: {
      runId: exp004Artifact.runId,
      executedAt: exp004Artifact.executedAt,
      datasetName: exp004Artifact.dataset.name,
      datasetHash: exp004Artifact.dataset.hashSha256,
      documentCount: exp004Artifact.dataset.turnCount,
      queryCount: exp004Artifact.dataset.plantedFactCount,
      models: [
        'Byte-Exact KV Prefix Cache Analyzer (64-tok blocks)',
        'Zod Typed Fact Ledger Compactor',
        'Deterministic Complexity Router (Fast/Frontier)',
      ],
      runtimeEngine: `${exp004Artifact.runtime.engine} · Node ${exp004Artifact.runtime.nodeVersion}`,
      command: exp004Artifact.command,
    },
    updatedAt: exp004Artifact.executedAt.slice(0, 10),
    title: {
      en: 'Context Compaction & Tiered Model Routing for Long-Running Agents',
      id: 'Kompaksi Konteks & Routing Model Bertingkat untuk Agen Jangka Panjang',
    },
    summary: {
      en: `Measured 25-turn agent session benchmark (${exp004Artifact.dataset.plantedFactCount} planted invariants & identifiers) comparing uncached full history, lossy prose sliding windows, and Zavgrid's Typed Fact Ledger + immutable KV prefix cache + tiered router.`,
      id: `Benchmark sesi agen 25-giliran terukur (${exp004Artifact.dataset.plantedFactCount} invarian & identifier tertanam) yang membandingkan riwayat penuh tanpa cache, sliding window prosa, dan Typed Fact Ledger + KV prefix cache imutabel + router bertingkat.`,
    },
    problem: {
      en: 'Multi-turn engineering agents accumulate noisy tool logs across 25+ turns, spiking input token cost and breaking KV prompt caching when dynamic headers mutate — while naive prose summarization silently drops exact hex codes, error codes, and SLO thresholds.',
      id: 'Agen engineering multi-turn menumpuk log tool yang bising dalam 25+ giliran, memicu lonjakan biaya token dan membatalkan KV prompt cache saat header berubah — sedangkan ringkasan prosa biasa diam-diam menghilangkan kode hex, kode error, dan ambang SLO.',
    },
    constraints: [
      {
        en: `Retain 100% of all ${exp004Artifact.dataset.plantedFactCount} planted session invariants, error codes, incident IDs, and numeric thresholds at turn 25.`,
        id: `Pertahankan 100% dari seluruh ${exp004Artifact.dataset.plantedFactCount} invarian sesi, kode error, ID insiden, dan ambang numerik hingga giliran ke-25.`,
      },
      {
        en: 'Keep leading system + tool schema prefix byte-for-byte immutable so KV prompt cache hit rate exceeds 70%.',
        id: 'Jaga prefix sistem + skema tool tetap imutabel byte-per-byte agar rasio hit KV prompt cache melampaui 70%.',
      },
      {
        en: 'Cut cumulative session cost by > 80% compared to an uncached single-frontier baseline.',
        id: 'Pangkas biaya kumulatif sesi > 80% dibandingkan baseline frontier tunggal tanpa cache.',
      },
    ],
    stack: [
      'TypeScript + Zod Ledger',
      'Byte-Exact KV Prefix Cache',
      '70%-Trigger Compactor',
      'Fast/Frontier Complexity Router',
    ],
    metrics: [
      {
        label: { en: 'Fact Retention', id: 'Retensi Fakta' },
        value: pct(compactBest.factRetentionRate),
        delta: signedPctDelta(compactBest.factRetentionRate, compactSliding.factRetentionRate),
      },
      {
        label: { en: 'Token Delta', id: 'Hemat Token' },
        value: `${(compactBest.tokenReductionVsBaseline * 100).toFixed(1)}%`,
      },
      {
        label: { en: 'KV Cache Hit', id: 'KV Cache Hit' },
        value: pct(compactBest.prefixCacheHitRate),
        delta: signedPctDelta(compactBest.prefixCacheHitRate, compactBaseline.prefixCacheHitRate),
      },
      {
        label: { en: 'Est. Cost / 1k', id: 'Est. Biaya / 1k' },
        value: compactBest.estCostPer1kTurns,
      },
    ],
    architecture: [
      { id: '01', label: 'PREFIX', sublabel: { en: 'Byte-immutable system + tool schema prefix', id: 'Prefix sistem + skema tool imutabel byte-per-byte' } },
      { id: '02', label: 'WINDOW', sublabel: { en: `Last ${exp004Artifact.ledgerSnapshot.recentVerbatimTurns} raw turns preserved verbatim`, id: `${exp004Artifact.ledgerSnapshot.recentVerbatimTurns} giliran terakhir disimpan utuh` } },
      { id: '03', label: 'LEDGER', sublabel: { en: `Compacts at turn ${exp004Artifact.ledgerSnapshot.compactionTriggeredAtTurn} into strict JSON facts`, id: `Kompaksi di turn ${exp004Artifact.ledgerSnapshot.compactionTriggeredAtTurn} ke ledger JSON ketat` }, accent: true },
      { id: '04', label: 'ROUTER', sublabel: { en: `${pct(compactBest.fastTierRoutingShare)} simple turns routed to Fast tier`, id: `${pct(compactBest.fastTierRoutingShare)} turn ringan dirutekan ke model Cepat` }, accent: true },
    ],
    tradeoffs: [
      {
        decision: { en: 'Typed JSON Fact Ledger over free-form prose summarization', id: 'Ledger Fakta JSON bertipe dibanding ringkasan prosa bebas' },
        alternative: { en: 'Variant A: Rolling 6-turn window + prose summary', id: 'Varian A: Window 6 giliran + ringkasan prosa' },
        rationale: {
          en: `Prose summarization cut tokens by ${Math.abs(compactSliding.tokenReductionVsBaseline * 100).toFixed(1)}% but suffered severe constraint amnesia (${compactSliding.factsRetained}/${compactSliding.totalPlantedFacts} facts retained = ${pct(compactSliding.factRetentionRate)}). The Typed Fact Ledger retained ${compactBest.factsRetained}/${compactBest.totalPlantedFacts} (100%) while cutting tokens by ${Math.abs(compactBest.tokenReductionVsBaseline * 100).toFixed(1)}%.`,
          id: `Ringkasan prosa memangkas token ${Math.abs(compactSliding.tokenReductionVsBaseline * 100).toFixed(1)}% tetapi mengalami amnesia batasan (${compactSliding.factsRetained}/${compactSliding.totalPlantedFacts} fakta = ${pct(compactSliding.factRetentionRate)}). Typed Fact Ledger mempertahankan ${compactBest.factsRetained}/${compactBest.totalPlantedFacts} (100%) sambil memangkas token ${Math.abs(compactBest.tokenReductionVsBaseline * 100).toFixed(1)}%.`,
        },
      },
      {
        decision: { en: 'Strict byte-for-byte prefix discipline + complexity routing', id: 'Disiplin prefix imutabel byte-per-byte + routing kompleksitas' },
        alternative: { en: 'Dynamic timestamp in line 1 + single Frontier model', id: 'Timestamp dinamis di baris 1 + model Frontier tunggal' },
        rationale: {
          en: `Removing dynamic line-1 headers raised measured KV prefix cache hits from 0.0% to ${pct(compactBest.prefixCacheHitRate)}, and combining caching with tiered routing slashed cost per 1k turns from ${compactBaseline.estCostPer1kTurns} to ${compactBest.estCostPer1kTurns} (-91.3%).`,
          id: `Menghapus header dinamis baris-1 menaikkan KV prefix cache hit terukur dari 0.0% ke ${pct(compactBest.prefixCacheHitRate)}, dan gabungan cache + routing bertingkat memangkas biaya/1k turn dari ${compactBaseline.estCostPer1kTurns} ke ${compactBest.estCostPer1kTurns} (-91.3%).`,
        },
      },
    ],
    benchmarkColumns: {
      primary: { en: 'Fact Retention', id: 'Retensi Fakta' },
      secondary: { en: 'Avg Tok · Cache', id: 'Tok · Cache' },
    },
    benchmarks: exp004Artifact.variants.map((v) => ({
      variant: v.label,
      primaryScore: `${v.factsRetained}/${v.totalPlantedFacts} (${pct(v.factRetentionRate)})`,
      secondaryScore: `${Math.round(v.avgInputTokensPerTurn)} · ${pct(v.prefixCacheHitRate)}`,
      p95Latency: `${v.p95CompactionMs}ms`,
      costPer1k: v.estCostPer1kTurns,
      verdict: v.verdict as BenchmarkRow['verdict'],
    })),
    traceTitle: {
      en: `Measured Compacted Session State Ledger (${exp004Artifact.runId})`,
      id: `Ledger State Sesi Terkompaksi Terukur (${exp004Artifact.runId})`,
    },
    traceSnippet: compactLedgerSnippet,
    lessons: [
      {
        en: 'Never inject dynamic timestamps at line 1 of a system prompt — our byte-level LCP measurement proved it drops KV prompt cache hit rate straight to 0.0%.',
        id: 'Jangan pernah menyisipkan timestamp dinamis di baris 1 system prompt — pengukuran LCP byte-level membuktikan rasio hit KV cache langsung jatuh ke 0.0%.',
      },
      {
        en: 'Prompt compaction without typed fact extraction looks cheap on token charts but silently destroys production reliability (14.3% exact fact retention in Variant A vs 100.0% in Variant B).',
        id: 'Kompaksi konteks tanpa ekstraksi fakta bertipe terlihat hemat di grafik token tetapi diam-diam merusak keandalan produksi (14.3% retensi fakta di Varian A vs 100.0% di Varian B).',
      },
    ],
    nextIteration: {
      en: 'Evaluate automated LLM-extracted JSON fact ledgers on 50-turn coding transcripts and measure compaction overhead under live provider prompt-caching headers.',
      id: 'Mengevaluasi ekstraksi ledger JSON otomatis oleh LLM pada transkrip coding 50-turn dan mengukur overhead kompaksi pada header prompt-caching provider live.',
    },
  },
];

export function getExperimentBySlug(slug: string): LabExperiment | undefined {
  return LAB_EXPERIMENTS.find((item) => item.slug === slug);
}
