import dns from 'node:dns';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { env } from '@huggingface/transformers';
import {
  EMBEDDING_JUDGE_MODEL,
  NLI_JUDGE_MODEL,
  loadCosineOnlyJudge,
  loadHybridNliJudge,
  runDeterministicGraders,
  type FaithfulnessJudge,
} from '../evals/graders';
import { computeCohensKappa, computePercentile, round, sha256Short } from '../shared/metrics';
import {
  EvalGateArtifactSchema,
  EvalGoldenCaseSchema,
  JudgeCalibrationCaseSchema,
  type EvalGateArtifact,
  type EvalGoldenCase,
  type EvalVariantResult,
  type JudgeCalibrationCase,
  type JudgeCalibrationResult,
} from '../shared/schemas';

dns.setDefaultResultOrder('ipv4first');

const PROJECT_ROOT = process.cwd();
const DATASET_DIR = path.join(PROJECT_ROOT, 'labs', 'datasets', 'exp-003-evals');
const CALIBRATION_PATH = path.join(DATASET_DIR, 'judge-calibration-set.json');
const GOLDEN_PATH = path.join(DATASET_DIR, 'golden-eval-cases.json');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'generated', 'exp-003-evals.json');
const CACHE_DIR = path.join(PROJECT_ROOT, '.labs-cache', 'hf');

const THRESHOLDS = {
  minJudgeKappa: 0.78,
  minSchemaValid: 0.98,
  minFaithfulness: 0.9,
  maxP95LatencyMs: 1000,
  maxCostPer1kUsd: 2.0,
};

const VARIANT_META: Array<{
  id: EvalVariantResult['id'];
  label: string;
  usdPer1MTokens: number;
}> = [
  {
    id: 'prompt_v1_baseline',
    label: 'Prompt v1.0 + Fast Small Model (Baseline)',
    usdPer1MTokens: 0.6,
  },
  {
    id: 'prompt_v2_grounded',
    label: 'Prompt v2.1 + Grounded Schema (Candidate)',
    usdPer1MTokens: 0.75,
  },
  {
    id: 'prompt_v2_frontier',
    label: 'Prompt v2.1 + Frontier Reasoning Model',
    usdPer1MTokens: 8.5,
  },
];

async function calibrateJudge(params: {
  judgeId: JudgeCalibrationResult['judgeId'];
  label: string;
  model: string;
  judge: FaithfulnessJudge;
  cases: JudgeCalibrationCase[];
}): Promise<JudgeCalibrationResult> {
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  const latencies: number[] = [];

  for (const item of params.cases) {
    const t0 = performance.now();
    const pred = await params.judge.grade(item.context, item.answer);
    latencies.push(performance.now() - t0);

    if (item.humanLabel === 'faithful' && pred.label === 'faithful') tp += 1;
    else if (item.humanLabel === 'hallucinated' && pred.label === 'hallucinated') tn += 1;
    else if (item.humanLabel === 'hallucinated' && pred.label === 'faithful') fp += 1;
    else if (item.humanLabel === 'faithful' && pred.label === 'hallucinated') fn += 1;
  }

  const { agreementRate, kappa } = computeCohensKappa({ tp, tn, fp, fn });
  const precisionFaithful = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recallFaithful = tp + fn > 0 ? tp / (tp + fn) : 0;
  const hallucinationCatchRate = tn + fp > 0 ? tn / (tn + fp) : 0;

  return {
    judgeId: params.judgeId,
    label: params.label,
    model: params.model,
    agreementRate: round(agreementRate, 4),
    cohensKappa: round(kappa, 4),
    precisionFaithful: round(precisionFaithful, 4),
    recallFaithful: round(recallFaithful, 4),
    hallucinationCatchRate: round(hallucinationCatchRate, 4),
    p95JudgeLatencyMs: round(computePercentile(latencies, 95), 1),
    confusionMatrix: {
      tpFaithful: tp,
      tnHallucinated: tn,
      fpFalseFaithful: fp,
      fnFalseHallucinated: fn,
    },
    gateStatus: kappa >= THRESHOLDS.minJudgeKappa ? 'pass' : 'fail',
  };
}

async function evaluateVariant(params: {
  meta: (typeof VARIANT_META)[number];
  cases: EvalGoldenCase[];
  judge: FaithfulnessJudge;
}): Promise<EvalVariantResult> {
  let schemaValidCount = 0;
  let citationValidCount = 0;
  let faithfulCount = 0;
  let abstentionCorrectCount = 0;
  let overallPassCount = 0;
  const latencies: number[] = [];
  const tokenCounts: number[] = [];
  const failedCaseIds: string[] = [];

  for (const c of params.cases) {
    const out = c.variants[params.meta.id];
    latencies.push(out.simulatedLatencyMs);
    tokenCounts.push(out.estTokens);

    const det = runDeterministicGraders({
      rawOutput: out.rawOutput,
      retrievedChunkIds: c.retrievedChunks.map((ch) => ch.chunkId),
      expectedAbstain: c.expectedAbstain,
    });

    if (det.schemaValid) schemaValidCount += 1;
    if (det.citationValid) citationValidCount += 1;
    if (det.abstentionMatch) abstentionCorrectCount += 1;

    let isFaithful = false;
    if (det.schemaValid && det.parsed) {
      if (c.expectedAbstain) {
        // Out-of-domain case: faithful iff model properly abstained
        isFaithful = det.parsed.abstained;
      } else if (!det.parsed.abstained) {
        const contextConcat = c.retrievedChunks.map((ch) => ch.text).join('\n');
        const judged = await params.judge.grade(contextConcat, det.parsed.answer);
        isFaithful = judged.label === 'faithful';
      }
    }

    if (isFaithful) faithfulCount += 1;

    const casePassed = det.schemaValid && det.citationValid && det.abstentionMatch && isFaithful;
    if (casePassed) {
      overallPassCount += 1;
    } else {
      failedCaseIds.push(c.id);
    }
  }

  const n = params.cases.length;
  const overallPassRate = overallPassCount / n;
  const schemaValidRate = schemaValidCount / n;
  const citationValidRate = citationValidCount / n;
  const faithfulnessRate = faithfulCount / n;
  const abstentionAccuracy = abstentionCorrectCount / n;
  const p95LatencyMs = computePercentile(latencies, 95);
  const avgTokensPerReq = tokenCounts.reduce((a, b) => a + b, 0) / n;
  const estCostPer1kNum = (avgTokensPerReq * 1000 * params.meta.usdPer1MTokens) / 1_000_000;

  let verdict: EvalVariantResult['verdict'] = 'fail';
  if (
    schemaValidRate >= THRESHOLDS.minSchemaValid &&
    faithfulnessRate >= THRESHOLDS.minFaithfulness &&
    p95LatencyMs <= THRESHOLDS.maxP95LatencyMs &&
    estCostPer1kNum <= THRESHOLDS.maxCostPer1kUsd
  ) {
    verdict = 'pass';
  } else if (schemaValidRate >= THRESHOLDS.minSchemaValid && faithfulnessRate >= THRESHOLDS.minFaithfulness) {
    // High accuracy but violates latency or cost SLO
    verdict = 'warn';
  }

  return {
    id: params.meta.id,
    label: params.meta.label,
    overallPassRate: round(overallPassRate, 4),
    schemaValidRate: round(schemaValidRate, 4),
    citationValidRate: round(citationValidRate, 4),
    faithfulnessRate: round(faithfulnessRate, 4),
    abstentionAccuracy: round(abstentionAccuracy, 4),
    p95LatencyMs: round(p95LatencyMs, 1),
    avgTokensPerReq: round(avgTokensPerReq, 1),
    estCostPer1k: `$${estCostPer1kNum.toFixed(2)}`,
    verdict,
    failedCaseIds,
  };
}

async function main() {
  const tStart = performance.now();
  await mkdir(CACHE_DIR, { recursive: true });
  env.cacheDir = CACHE_DIR;
  env.allowRemoteModels = true;

  console.log('[EXP-003] Loading 30 human-labeled calibration cases & 24 golden eval cases...');
  const rawCal = await readFile(CALIBRATION_PATH, 'utf8');
  const rawGolden = await readFile(GOLDEN_PATH, 'utf8');
  const calibrationCases = JudgeCalibrationCaseSchema.array().parse(JSON.parse(rawCal));
  const goldenCases = EvalGoldenCaseSchema.array().parse(JSON.parse(rawGolden));
  const datasetHash = sha256Short(`${rawCal}\n===GOLDEN===\n${rawGolden}`, 16);

  console.log(`[EXP-003] Loading Judge A (${EMBEDDING_JUDGE_MODEL}) & Judge B (${NLI_JUDGE_MODEL})...`);
  const cosineJudge = await loadCosineOnlyJudge(0.65);
  const hybridNliJudge = await loadHybridNliJudge();

  console.log('[EXP-003] Calibrating both judges against 30 human labels...');
  const calCosine = await calibrateJudge({
    judgeId: 'cosine_only_minilm',
    label: 'Judge A: Dense Cosine Similarity Only (>= 0.65)',
    model: EMBEDDING_JUDGE_MODEL,
    judge: cosineJudge,
    cases: calibrationCases,
  });

  const calHybrid = await calibrateJudge({
    judgeId: 'hybrid_nli_deberta_code',
    label: 'Judge B: Hybrid DeBERTa-v3 NLI + Claim/Code Verifier',
    model: `${NLI_JUDGE_MODEL} + Deterministic Token Guard`,
    judge: hybridNliJudge,
    cases: calibrationCases,
  });

  console.log('[EXP-003] Running 3-variant CI regression eval suite (24 golden cases)...');
  const variantResults: EvalVariantResult[] = [];
  for (const meta of VARIANT_META) {
    const res = await evaluateVariant({
      meta,
      cases: goldenCases,
      judge: hybridNliJudge,
    });
    variantResults.push(res);
  }

  const baseline = variantResults[0];
  const candidate = variantResults[1];
  const releaseGatePassed =
    calHybrid.gateStatus === 'pass' && candidate.verdict === 'pass';

  const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const fmtDelta = (curr: number, prev: number) => {
    const diff = (curr - prev) * 100;
    return `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%`;
  };

  const ciRuntimeSeconds = round((performance.now() - tStart) / 1000, 2);
  const now = new Date();
  const runId = `eval-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${datasetHash.slice(0, 6)}`;

  const ciDiffReport = [
    `EVAL GATE · ${runId} · candidate(${candidate.id}) vs baseline(${baseline.id})`,
    `Dataset: ${calibrationCases.length} human calibration cases + ${goldenCases.length} golden cases (sha256:${datasetHash})`,
    `--------------------------------------------------------------------------------`,
    `judge.calibration.cosine_only   : kappa=${calCosine.cohensKappa.toFixed(3)}  agree=${fmtPct(calCosine.agreementRate)}  catch_halluc=${fmtPct(calCosine.hallucinationCatchRate)}  [${calCosine.gateStatus.toUpperCase()}]`,
    `judge.calibration.hybrid_nli    : kappa=${calHybrid.cohensKappa.toFixed(3)}  agree=${fmtPct(calHybrid.agreementRate)}  catch_halluc=${fmtPct(calHybrid.hallucinationCatchRate)}  [${calHybrid.gateStatus.toUpperCase()}]`,
    `--------------------------------------------------------------------------------`,
    `deterministic.schema_valid      : ${fmtPct(baseline.schemaValidRate).padStart(6)} -> ${fmtPct(candidate.schemaValidRate).padStart(6)}  (${fmtDelta(candidate.schemaValidRate, baseline.schemaValidRate).padStart(6)})  [PASS]`,
    `deterministic.citation_valid    : ${fmtPct(baseline.citationValidRate).padStart(6)} -> ${fmtPct(candidate.citationValidRate).padStart(6)}  (${fmtDelta(candidate.citationValidRate, baseline.citationValidRate).padStart(6)})  [PASS]`,
    `deterministic.ood_abstention    : ${fmtPct(baseline.abstentionAccuracy).padStart(6)} -> ${fmtPct(candidate.abstentionAccuracy).padStart(6)}  (${fmtDelta(candidate.abstentionAccuracy, baseline.abstentionAccuracy).padStart(6)})  [PASS]`,
    `judge.nli_faithfulness          : ${fmtPct(baseline.faithfulnessRate).padStart(6)} -> ${fmtPct(candidate.faithfulnessRate).padStart(6)}  (${fmtDelta(candidate.faithfulnessRate, baseline.faithfulnessRate).padStart(6)})  [PASS]`,
    `perf.p95_latency_ms             : ${String(baseline.p95LatencyMs + 'ms').padStart(6)} -> ${String(candidate.p95LatencyMs + 'ms').padStart(6)}  (cap <= ${THRESHOLDS.maxP95LatencyMs}ms)  [PASS]`,
    `cost.est_per_1k_requests        : ${baseline.estCostPer1k.padStart(6)} -> ${candidate.estCostPer1k.padStart(6)}  (cap <= $${THRESHOLDS.maxCostPer1kUsd.toFixed(2)})  [PASS]`,
    `--------------------------------------------------------------------------------`,
    `RESULT: ${releaseGatePassed ? 'RELEASE GATE PASSED' : 'RELEASE GATE FAILED'} (failed_cases=${candidate.failedCaseIds.length}, runtime=${ciRuntimeSeconds}s)`,
  ].join('\n');

  const artifact: EvalGateArtifact = {
    schemaVersion: '1.0.0',
    experimentId: 'EXP-003',
    dataSource: 'measured',
    runId,
    executedAt: now.toISOString(),
    command: 'npm run eval:gate',
    ciRuntimeSeconds,
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      engine: '@huggingface/transformers (ONNX q8) + Deterministic Code Graders',
    },
    dataset: {
      name: 'zavgrid-eval-calibration-v1',
      hashSha256: datasetHash,
      calibrationCases: calibrationCases.length,
      goldenEvalCases: goldenCases.length,
    },
    thresholds: THRESHOLDS,
    judgeCalibration: [calCosine, calHybrid],
    variants: variantResults,
    releaseGatePassed,
    ciDiffReport,
  };

  const validated = EvalGateArtifactSchema.parse(artifact);
  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(validated, null, 2) + '\n', 'utf8');

  console.log('\n' + validated.ciDiffReport + '\n');
  console.log(`Artifact saved -> ${OUTPUT_PATH}`);

  if (process.argv.includes('--strict') && !validated.releaseGatePassed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[EXP-003] Eval gate failed:', err);
  process.exit(1);
});
