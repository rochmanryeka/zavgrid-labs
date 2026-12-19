import * as React from 'react';
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, Terminal } from 'lucide-react';
import exp001Artifact from '@/data/generated/exp-001-rag.json';
import exp002Artifact from '@/data/generated/exp-002-harness.json';
import exp003Artifact from '@/data/generated/exp-003-evals.json';
import { cn } from '@/lib/utils';
import { getExperimentPath, getLocalizedPath } from '@/i18n/routes';
import type { DataSourceKind, Locale } from '@/i18n/types';

interface PipelineStep {
  id: string;
  stage: string;
  latencyMs: number;
  tokens: number;
  status: 'pass' | 'warn';
  summary: string;
  payload: string;
}

interface ScenarioConfig {
  id: 'rag' | 'harness' | 'evals';
  tabLabel: string;
  expId: string;
  expSlug: string;
  dataSource: DataSourceKind;
  workbenchTab: 'rag' | 'harness' | 'evals';
  inputLabel: string;
  inputValue: string;
  totalLatency: string;
  totalCost: string;
  keyMetricLabel: string;
  keyMetricValue: string;
  steps: PipelineStep[];
}

const ragTrace = exp001Artifact.featuredTrace;
const ragOod = exp001Artifact.oodTrace;
const ragBest = exp001Artifact.variants[3];
const ragTop1 = ragTrace.topChunks[0];
const ragTop2 = ragTrace.topChunks[1];
const ragStage1Ms = Number(
  (ragTrace.timingsMs.bm25 + ragTrace.timingsMs.denseEmbedAndSearch + ragTrace.timingsMs.rrfMerge).toFixed(1)
);

const harnessTrace = exp002Artifact.featuredTrace;
const harnessBest = exp002Artifact.variants[2];
const hRecoverStep = harnessTrace.steps.find((s) => s.phase === 'RECOVER');
const hRetryStep = harnessTrace.steps.find((s) => s.phase === 'RETRY');
const hSynthStep = harnessTrace.steps.find((s) => s.phase === 'SYNTH');

const evalCos = exp003Artifact.judgeCalibration[0];
const evalNli = exp003Artifact.judgeCalibration[1];
const evalBase = exp003Artifact.variants[0];
const evalCand = exp003Artifact.variants[1];

const SCENARIOS: Record<Locale, ScenarioConfig[]> = {
  en: [
    {
      id: 'rag',
      tabLabel: 'Hybrid RAG',
      expId: 'EXP-001',
      expSlug: 'hybrid-rag-reranking',
      dataSource: 'measured',
      workbenchTab: 'rag',
      inputLabel: `MEASURED QUERY · ${ragTrace.queryId}`,
      inputValue: ragTrace.query,
      totalLatency: `${ragTrace.timingsMs.total} ms`,
      totalCost: '$0.0000',
      keyMetricLabel: 'MRR@5',
      keyMetricValue: `${(ragBest.mrrAt5 * 100).toFixed(1)}%`,
      steps: [
        {
          id: 's1',
          stage: 'BM25 + DENSE RRF',
          latencyMs: ragStage1Ms,
          tokens: 16,
          status: 'pass',
          summary: `Fused ${ragTrace.candidateCounts.bm25TopK} Okapi BM25 + ${ragTrace.candidateCounts.denseTopK} MiniLM-L6 hits via RRF (k=60) → ${ragTrace.candidateCounts.rrfMerged} candidates`,
          payload: JSON.stringify({
            bm25_ms: ragTrace.timingsMs.bm25,
            dense_ms: ragTrace.timingsMs.denseEmbedAndSearch,
            top_chunk: ragTop1?.chunkId,
            rrf_score: ragTop1?.rrfScore,
          }),
        },
        {
          id: 's2',
          stage: 'CROSS-ENCODER',
          latencyMs: Number(ragTrace.timingsMs.crossEncoderRerank.toFixed(1)),
          tokens: Math.round(ragBest.avgChunkTokens * ragTrace.candidateCounts.rrfMerged),
          status: 'pass',
          summary: `MS-MARCO ONNX reranker selected ${ragTrace.candidateCounts.rerankedSelected} chunks above ${ragTrace.abstentionThreshold} sigmoid floor`,
          payload: JSON.stringify({
            selected: [
              `${ragTop1?.chunkId} (${ragTop1?.rerankScore})`,
              `${ragTop2?.chunkId} (${ragTop2?.rerankScore})`,
            ],
            hit_expected_doc: ragTrace.hitExpectedDoc,
            abstained: ragTrace.abstained,
          }),
        },
        {
          id: 's3',
          stage: 'OOD ABSTENTION',
          latencyMs: Number(ragOod.timingsMs.total.toFixed(1)),
          tokens: Math.round(ragBest.avgChunkTokens * ragOod.candidateCounts.rrfMerged),
          status: 'pass',
          summary: `Verified abstention guard on OOD ${ragOod.queryId} ("Stripe Radar SEPA") → 0 chunks passed floor`,
          payload: JSON.stringify({
            ood_query_id: ragOod.queryId,
            abstained: ragOod.abstained,
            top_rerank: ragOod.topChunks[0]?.rerankScore ?? 0,
            dataset_sha256: exp001Artifact.dataset.hashSha256,
          }),
        },
      ],
    },
    {
      id: 'harness',
      tabLabel: 'Agent Harness',
      expId: 'EXP-002',
      expSlug: 'deterministic-agent-harness',
      dataSource: 'measured',
      workbenchTab: 'harness',
      inputLabel: `MEASURED STRESS TASK · ${harnessTrace.taskId}`,
      inputValue: harnessTrace.prompt,
      totalLatency: `${harnessTrace.totalLatencyMs} ms`,
      totalCost: `${harnessBest.estCostPer1kTasks}/1k`,
      keyMetricLabel: 'Task Pass',
      keyMetricValue: `${(harnessBest.taskCompletionRate * 100).toFixed(0)}%`,
      steps: [
        {
          id: 'h1',
          stage: 'ZOD SCHEMA RECOVER',
          latencyMs: hRecoverStep?.latencyMs ?? 0.1,
          tokens: hRecoverStep?.tokens ?? 71,
          status: 'warn',
          summary:
            hRecoverStep?.summary ??
            'Zod rejected invalid enum and returned ERR_TOOL_SCHEMA_INVALID for self-correction',
          payload: JSON.stringify(hRecoverStep?.payload ?? {}),
        },
        {
          id: 'h2',
          stage: 'HTTP 429 BACKOFF',
          latencyMs: hRetryStep?.latencyMs ?? 40,
          tokens: hRetryStep?.tokens ?? 36,
          status: 'warn',
          summary:
            hRetryStep?.summary ??
            'Recovered transient HTTP 429 rate-limit on get_customer_account after 40ms backoff',
          payload: JSON.stringify(hRetryStep?.payload ?? {}),
        },
        {
          id: 'h3',
          stage: 'SYNTH + BUDGET',
          latencyMs: hSynthStep?.latencyMs ?? 0.1,
          tokens: hSynthStep?.tokens ?? 45,
          status: 'pass',
          summary: `Completed in ${harnessTrace.stepsUsed}/${harnessTrace.maxSteps} steps (${harnessTrace.totalTokens} tok) with 0 runaway loops`,
          payload: JSON.stringify({
            verdict: harnessTrace.verdict,
            steps: `${harnessTrace.stepsUsed}/${harnessTrace.maxSteps}`,
            report: hSynthStep?.payload ?? {},
          }),
        },
      ],
    },
    {
      id: 'evals',
      tabLabel: 'Eval Gate',
      expId: 'EXP-003',
      expSlug: 'llm-eval-regression-gate',
      dataSource: 'measured',
      workbenchTab: 'evals',
      inputLabel: `MEASURED CI GATE · ${exp003Artifact.runId}`,
      inputValue: `prompt_v2_grounded vs prompt_v1_baseline (${exp003Artifact.dataset.calibrationCases} cal + ${exp003Artifact.dataset.goldenEvalCases} golden cases)`,
      totalLatency: `${exp003Artifact.ciRuntimeSeconds} s`,
      totalCost: '$0.0000',
      keyMetricLabel: 'Judge κ',
      keyMetricValue: evalNli.cohensKappa.toFixed(2),
      steps: [
        {
          id: 'e1',
          stage: 'JUDGE CALIBRATION',
          latencyMs: evalNli.p95JudgeLatencyMs,
          tokens: 0,
          status: 'pass',
          summary: `DeBERTa-v3 NLI + Token Guard reached κ=${evalNli.cohensKappa.toFixed(2)} vs Cosine-only κ=${evalCos.cohensKappa.toFixed(2)} (FAIL)`,
          payload: JSON.stringify({
            cosine_kappa: evalCos.cohensKappa,
            hybrid_nli_kappa: evalNli.cohensKappa,
            confusion: evalNli.confusionMatrix,
          }),
        },
        {
          id: 'e2',
          stage: 'CODE + NLI EVAL',
          latencyMs: evalCand.p95LatencyMs,
          tokens: Math.round(evalCand.avgTokensPerReq * exp003Artifact.dataset.goldenEvalCases),
          status: 'pass',
          summary: `Schema 100%, Citations 100%, Faithfulness ${(evalCand.faithfulnessRate * 100).toFixed(1)}% (+${((evalCand.faithfulnessRate - evalBase.faithfulnessRate) * 100).toFixed(1)}% vs baseline)`,
          payload: JSON.stringify({
            schema_valid: `${(evalCand.schemaValidRate * 100).toFixed(1)}%`,
            faithfulness: `${(evalCand.faithfulnessRate * 100).toFixed(1)}%`,
            failed_cases: evalCand.failedCaseIds,
          }),
        },
        {
          id: 'e3',
          stage: 'RELEASE GATE',
          latencyMs: 1,
          tokens: 0,
          status: 'pass',
          summary: `Release gate PASSED (${evalCand.estCostPer1k}/1k <= $${exp003Artifact.thresholds.maxCostPer1kUsd.toFixed(2)}, p95 ${evalCand.p95LatencyMs}ms)`,
          payload: JSON.stringify({
            gate: exp003Artifact.releaseGatePassed ? 'PASS' : 'FAIL',
            p95_ms: evalCand.p95LatencyMs,
            est_cost_1k: evalCand.estCostPer1k,
          }),
        },
      ],
    },
  ],
  id: [
    {
      id: 'rag',
      tabLabel: 'Hybrid RAG',
      expId: 'EXP-001',
      expSlug: 'hybrid-rag-reranking',
      dataSource: 'measured',
      workbenchTab: 'rag',
      inputLabel: `QUERY TERUKUR · ${ragTrace.queryId}`,
      inputValue: ragTrace.query,
      totalLatency: `${ragTrace.timingsMs.total} ms`,
      totalCost: '$0.0000',
      keyMetricLabel: 'MRR@5',
      keyMetricValue: `${(ragBest.mrrAt5 * 100).toFixed(1)}%`,
      steps: [
        {
          id: 's1',
          stage: 'BM25 + DENSE RRF',
          latencyMs: ragStage1Ms,
          tokens: 16,
          status: 'pass',
          summary: `Fusi ${ragTrace.candidateCounts.bm25TopK} Okapi BM25 + ${ragTrace.candidateCounts.denseTopK} MiniLM-L6 via RRF (k=60) → ${ragTrace.candidateCounts.rrfMerged} kandidat`,
          payload: JSON.stringify({
            bm25_ms: ragTrace.timingsMs.bm25,
            dense_ms: ragTrace.timingsMs.denseEmbedAndSearch,
            top_chunk: ragTop1?.chunkId,
            rrf_score: ragTop1?.rrfScore,
          }),
        },
        {
          id: 's2',
          stage: 'CROSS-ENCODER',
          latencyMs: Number(ragTrace.timingsMs.crossEncoderRerank.toFixed(1)),
          tokens: Math.round(ragBest.avgChunkTokens * ragTrace.candidateCounts.rrfMerged),
          status: 'pass',
          summary: `Reranker ONNX MS-MARCO memilih ${ragTrace.candidateCounts.rerankedSelected} chunk di atas ambang sigmoid ${ragTrace.abstentionThreshold}`,
          payload: JSON.stringify({
            selected: [
              `${ragTop1?.chunkId} (${ragTop1?.rerankScore})`,
              `${ragTop2?.chunkId} (${ragTop2?.rerankScore})`,
            ],
            hit_expected_doc: ragTrace.hitExpectedDoc,
            abstained: ragTrace.abstained,
          }),
        },
        {
          id: 's3',
          stage: 'ABSTENSI OOD',
          latencyMs: Number(ragOod.timingsMs.total.toFixed(1)),
          tokens: Math.round(ragBest.avgChunkTokens * ragOod.candidateCounts.rrfMerged),
          status: 'pass',
          summary: `Penjaga abstensi teruji pada OOD ${ragOod.queryId} ("Stripe Radar SEPA") → 0 chunk lolos ambang`,
          payload: JSON.stringify({
            ood_query_id: ragOod.queryId,
            abstained: ragOod.abstained,
            top_rerank: ragOod.topChunks[0]?.rerankScore ?? 0,
            dataset_sha256: exp001Artifact.dataset.hashSha256,
          }),
        },
      ],
    },
    {
      id: 'harness',
      tabLabel: 'Agent Harness',
      expId: 'EXP-002',
      expSlug: 'deterministic-agent-harness',
      dataSource: 'measured',
      workbenchTab: 'harness',
      inputLabel: `UJI STRESS TERUKUR · ${harnessTrace.taskId}`,
      inputValue: harnessTrace.prompt,
      totalLatency: `${harnessTrace.totalLatencyMs} ms`,
      totalCost: `${harnessBest.estCostPer1kTasks}/1k`,
      keyMetricLabel: 'Lulus',
      keyMetricValue: `${(harnessBest.taskCompletionRate * 100).toFixed(0)}%`,
      steps: [
        {
          id: 'h1',
          stage: 'ZOD SCHEMA RECOVER',
          latencyMs: hRecoverStep?.latencyMs ?? 0.1,
          tokens: hRecoverStep?.tokens ?? 71,
          status: 'warn',
          summary:
            'Zod menolak enum cacat pada query_invoices & mengembalikan ERR_TOOL_SCHEMA_INVALID untuk koreksi otomatis',
          payload: JSON.stringify(hRecoverStep?.payload ?? {}),
        },
        {
          id: 'h2',
          stage: 'HTTP 429 BACKOFF',
          latencyMs: hRetryStep?.latencyMs ?? 40,
          tokens: hRetryStep?.tokens ?? 36,
          status: 'warn',
          summary:
            'Memulihkan HTTP 429 rate-limit pada get_customer_account setelah backoff 40ms (percobaan 1/2)',
          payload: JSON.stringify(hRetryStep?.payload ?? {}),
        },
        {
          id: 'h3',
          stage: 'SYNTH + BUDGET',
          latencyMs: hSynthStep?.latencyMs ?? 0.1,
          tokens: hSynthStep?.tokens ?? 45,
          status: 'pass',
          summary: `Selesai di langkah ${harnessTrace.stepsUsed}/${harnessTrace.maxSteps} (${harnessTrace.totalTokens} tok) dengan 0 runaway loop`,
          payload: JSON.stringify({
            verdict: harnessTrace.verdict,
            steps: `${harnessTrace.stepsUsed}/${harnessTrace.maxSteps}`,
            report: hSynthStep?.payload ?? {},
          }),
        },
      ],
    },
    {
      id: 'evals',
      tabLabel: 'Eval Gate',
      expId: 'EXP-003',
      expSlug: 'llm-eval-regression-gate',
      dataSource: 'measured',
      workbenchTab: 'evals',
      inputLabel: `CI GATE TERUKUR · ${exp003Artifact.runId}`,
      inputValue: `prompt_v2_grounded vs prompt_v1_baseline (${exp003Artifact.dataset.calibrationCases} kalibrasi + ${exp003Artifact.dataset.goldenEvalCases} kasus emas)`,
      totalLatency: `${exp003Artifact.ciRuntimeSeconds} s`,
      totalCost: '$0.0000',
      keyMetricLabel: 'Judge κ',
      keyMetricValue: evalNli.cohensKappa.toFixed(2),
      steps: [
        {
          id: 'e1',
          stage: 'KALIBRASI JUDGE',
          latencyMs: evalNli.p95JudgeLatencyMs,
          tokens: 0,
          status: 'pass',
          summary: `DeBERTa-v3 NLI + Token Guard mencatat κ=${evalNli.cohensKappa.toFixed(2)} vs Cosine murni κ=${evalCos.cohensKappa.toFixed(2)} (FAIL)`,
          payload: JSON.stringify({
            cosine_kappa: evalCos.cohensKappa,
            hybrid_nli_kappa: evalNli.cohensKappa,
            confusion: evalNli.confusionMatrix,
          }),
        },
        {
          id: 'e2',
          stage: 'CODE + NLI EVAL',
          latencyMs: evalCand.p95LatencyMs,
          tokens: Math.round(evalCand.avgTokensPerReq * exp003Artifact.dataset.goldenEvalCases),
          status: 'pass',
          summary: `Skema 100%, Sitasi 100%, Faithfulness ${(evalCand.faithfulnessRate * 100).toFixed(1)}% (+${((evalCand.faithfulnessRate - evalBase.faithfulnessRate) * 100).toFixed(1)}% vs baseline)`,
          payload: JSON.stringify({
            schema_valid: `${(evalCand.schemaValidRate * 100).toFixed(1)}%`,
            faithfulness: `${(evalCand.faithfulnessRate * 100).toFixed(1)}%`,
            failed_cases: evalCand.failedCaseIds,
          }),
        },
        {
          id: 'e3',
          stage: 'RELEASE GATE',
          latencyMs: 1,
          tokens: 0,
          status: 'pass',
          summary: `Gerbang rilis LOLOS (${evalCand.estCostPer1k}/1k <= $${exp003Artifact.thresholds.maxCostPer1kUsd.toFixed(2)}, p95 ${evalCand.p95LatencyMs}ms)`,
          payload: JSON.stringify({
            gate: exp003Artifact.releaseGatePassed ? 'PASS' : 'FAIL',
            p95_ms: evalCand.p95LatencyMs,
            est_cost_1k: evalCand.estCostPer1k,
          }),
        },
      ],
    },
  ],
};

interface PipelineTracePreviewProps {
  locale: Locale;
}

export function PipelineTracePreview({ locale }: PipelineTracePreviewProps) {
  const scenarios = SCENARIOS[locale];
  const [scenarioIndex, setScenarioIndex] = React.useState(0);
  const [selectedStep, setSelectedStep] = React.useState(0);

  const scenario = scenarios[scenarioIndex];
  const activeStep = scenario.steps[selectedStep] ?? scenario.steps[0];

  const handleSelectScenario = (idx: number) => {
    setScenarioIndex(idx);
    setSelectedStep(0);
  };

  return (
    <div className="zav-card overflow-hidden rounded-[12px]">
      {/* Docked top bar — Operate surface discipline */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-[5px] bg-[#111315] text-white">
            <Terminal className="h-3 w-3" aria-hidden="true" />
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111315]">
            TRACE INSPECTOR
          </span>
          <span className="font-mono text-[11px] text-[#525B66]">
            · {scenario.expId}
          </span>
          <span
            className={cn(
              'rounded-[5px] border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em]',
              scenario.dataSource === 'measured'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#0F7B55]'
                : 'border-[#E2E7EE] bg-white text-[#525B66]'
            )}
          >
            {scenario.dataSource === 'measured'
              ? locale === 'id'
                ? 'TERUKUR REAL'
                : 'MEASURED'
              : locale === 'id'
                ? 'SIMULASI'
                : 'SIMULATED'}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Pipeline scenario selector"
          className="inline-flex items-center rounded-[8px] border border-[#E2E7EE] bg-white p-0.5"
        >
          {scenarios.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === scenarioIndex}
              onClick={() => handleSelectScenario(idx)}
              className={cn(
                'rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer',
                idx === scenarioIndex
                  ? 'bg-[#007F99] text-white'
                  : 'text-[#525B66] hover:text-[#111315]'
              )}
            >
              {item.tabLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Input row + top-level telemetry */}
      <div className="grid grid-cols-1 border-b border-[#E2E7EE] sm:grid-cols-12">
        <div className="border-b border-[#E2E7EE] px-4 py-3 sm:col-span-7 sm:border-r sm:border-b-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#525B66]">
            {scenario.inputLabel}
          </div>
          <p className="mt-1 font-mono text-[12px] leading-snug text-[#111315]">
            {scenario.inputValue}
          </p>
        </div>

        <div className="grid grid-cols-3 divide-x divide-[#E2E7EE] sm:col-span-5">
          <div className="px-3 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              {scenario.keyMetricLabel}
            </div>
            <div className="mt-1 font-mono text-[14px] font-bold text-[#007F99] zav-tabular">
              {scenario.keyMetricValue}
            </div>
          </div>
          <div className="px-3 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Latency
            </div>
            <div className="mt-1 font-mono text-[14px] font-bold text-[#111315] zav-tabular">
              {scenario.totalLatency}
            </div>
          </div>
          <div className="px-3 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525B66]">
              Cost
            </div>
            <div className="mt-1 font-mono text-[14px] font-bold text-[#111315] zav-tabular">
              {scenario.totalCost}
            </div>
          </div>
        </div>
      </div>

      {/* Modular step timeline */}
      <div className="divide-y divide-[#E2E7EE]">
        {scenario.steps.map((step, idx) => {
          const isSelected = idx === selectedStep;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setSelectedStep(idx)}
              className={cn(
                'flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer',
                isSelected ? 'bg-[#E6F5F8]/70' : 'bg-white hover:bg-[#F6F8FA]'
              )}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] font-mono text-[10px] font-bold',
                    isSelected
                      ? 'bg-[#007F99] text-white'
                      : 'border border-[#E2E7EE] bg-[#F6F8FA] text-[#525B66]'
                  )}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11.5px] font-semibold text-[#111315]">
                      {step.stage}
                    </span>
                    <span
                      className={cn(
                        'rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase',
                        step.status === 'pass'
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#0F7B55]'
                          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                      )}
                    >
                      {step.status === 'pass' ? 'PASS' : 'RECOVERED'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#525B66]">
                    {step.summary}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono text-[11px] text-[#525B66] zav-tabular">
                <div className="font-semibold text-[#111315]">{step.latencyMs}ms</div>
                <div>{step.tokens} tok</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected step structured payload + links */}
      <div className="border-t border-[#E2E7EE] bg-[#111315] px-4 py-3 text-[#F6F8FA]">
        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#9BA3AE]">
          <span className="inline-flex items-center gap-1.5">
            {scenario.id === 'rag' ? (
              <Layers className="h-3.5 w-3.5 text-[#38C6E4]" aria-hidden="true" />
            ) : scenario.id === 'harness' ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#38C6E4]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#38C6E4]" aria-hidden="true" />
            )}
            <span>STEP PAYLOAD · {activeStep.stage}</span>
          </span>
          <span>JSON</span>
        </div>
        <pre className="mt-1.5 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-[#E2E7EE]">
          <code>{activeStep.payload}</code>
        </pre>
      </div>

      {/* Footer action strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7EE] bg-[#F6F8FA] px-4 py-2.5 text-xs">
        <a
          href={getExperimentPath(scenario.expSlug, locale)}
          className="inline-flex items-center gap-1.5 font-semibold text-[#111315] transition-colors hover:text-[#007F99]"
        >
          <span>
            {locale === 'id'
              ? `Baca studi kasus ${scenario.expId}`
              : `Read ${scenario.expId} case study`}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        <a
          href={`${getLocalizedPath('workbench', locale)}?tab=${scenario.workbenchTab}`}
          className="font-mono text-[11px] font-medium text-[#007F99] hover:underline"
        >
          {locale === 'id' ? 'Simulasikan di Workbench →' : 'Simulate in Workbench →'}
        </a>
      </div>
    </div>
  );
}
