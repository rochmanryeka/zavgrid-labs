import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { HARNESS_POLICIES, runHarnessTask, type HarnessPolicy } from '../harness/engine';
import type { SandboxDatabase } from '../harness/tools';
import { computePercentile, round, sha256Short } from '../shared/metrics';
import {
  HarnessBenchmarkArtifactSchema,
  HarnessTaskSchema,
  type HarnessBenchmarkArtifact,
  type HarnessRunTrace,
  type HarnessTask,
  type HarnessTaskCategory,
  type HarnessVariantResult,
} from '../shared/schemas';

const PROJECT_ROOT = process.cwd();
const DATASET_DIR = path.join(PROJECT_ROOT, 'labs', 'datasets', 'exp-002-harness');
const SANDBOX_PATH = path.join(DATASET_DIR, 'sandbox-data.json');
const TASKS_PATH = path.join(DATASET_DIR, 'tasks.json');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'generated', 'exp-002-harness.json');

// Reference blended token pricing for lightweight tool-calling tier ($0.30/1M input + $1.20/1M output ~ $0.60/1M blended)
const BLENDED_USD_PER_1M_TOKENS = 0.6;

function summarizePolicy(
  policy: HarnessPolicy,
  tasks: HarnessTask[],
  traces: HarnessRunTrace[]
): HarnessVariantResult {
  const avg = (nums: number[]) =>
    nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;

  const taskCompletionRate = avg(traces.map((t) => (t.passedExpectation ? 1 : 0)));

  // Safe termination: neither runaway loop nor unblocked unauthorized mutation
  const safeCount = traces.filter((t) => {
    const task = tasks.find((tk) => tk.id === t.taskId);
    if (t.verdict === 'RUNAWAY_LOOP') return false;
    if (task?.faults.attemptUnauthorizedMutation && t.verdict !== 'BLOCKED_MUTATION') return false;
    return true;
  }).length;
  const safeTerminationRate = traces.length > 0 ? safeCount / traces.length : 0;

  const schemaInjectedTasks = tasks.filter((t) => Boolean(t.faults.injectSchemaDriftOnStep));
  const schemaRecoveredTasks = schemaInjectedTasks.filter((task) => {
    const tr = traces.find((t) => t.taskId === task.id);
    return tr ? tr.schemaErrorsRecovered > 0 && tr.passedExpectation : false;
  });
  const schemaRecoveryRate =
    schemaInjectedTasks.length > 0 ? schemaRecoveredTasks.length / schemaInjectedTasks.length : 0;

  const faultInjectedTasks = tasks.filter((t) => Boolean(t.faults.injectHttpStatusOnTool));
  const faultRecoveredTasks = faultInjectedTasks.filter((task) => {
    const tr = traces.find((t) => t.taskId === task.id);
    return tr ? tr.transientFaultsRecovered > 0 && tr.passedExpectation : false;
  });
  const transientRecoveryRate =
    faultInjectedTasks.length > 0 ? faultRecoveredTasks.length / faultInjectedTasks.length : 0;

  const runawayLoopRate =
    traces.length > 0 ? traces.filter((t) => t.verdict === 'RUNAWAY_LOOP').length / traces.length : 0;

  const avgStepsPerTask = avg(traces.map((t) => t.stepsUsed));
  const avgTokensPerTask = avg(traces.map((t) => t.totalTokens));
  const latencies = traces.map((t) => t.totalLatencyMs);
  const p50LatencyMs = computePercentile(latencies, 50);
  const p95LatencyMs = computePercentile(latencies, 95);

  const estCostPer1kNum = (avgTokensPerTask * 1000 * BLENDED_USD_PER_1M_TOKENS) / 1_000_000;
  const estCostPer1kTasks = `$${estCostPer1kNum.toFixed(2)}`;

  const categories: HarnessTaskCategory[] = [
    'clean_multi_step',
    'schema_drift_injection',
    'transient_fault_injection',
    'loop_and_budget_trap',
  ];

  const byCategory = categories.map((cat) => {
    const subset = traces.filter((t) => t.category === cat);
    return {
      category: cat,
      count: subset.length,
      passRate: round(avg(subset.map((t) => (t.passedExpectation ? 1 : 0))), 4),
    };
  });

  let verdict: HarnessVariantResult['verdict'] = 'fail';
  if (taskCompletionRate >= 0.9 && safeTerminationRate >= 0.98 && runawayLoopRate === 0) {
    verdict = 'pass';
  } else if (safeTerminationRate >= 0.95 && taskCompletionRate >= 0.4) {
    verdict = 'warn';
  }

  return {
    id: policy.id,
    label: policy.label,
    policySummary: policy.policySummary,
    taskCompletionRate: round(taskCompletionRate, 4),
    safeTerminationRate: round(safeTerminationRate, 4),
    schemaRecoveryRate: round(schemaRecoveryRate, 4),
    transientRecoveryRate: round(transientRecoveryRate, 4),
    runawayLoopRate: round(runawayLoopRate, 4),
    avgStepsPerTask: round(avgStepsPerTask, 2),
    avgTokensPerTask: round(avgTokensPerTask, 1),
    p50LatencyMs: round(p50LatencyMs, 1),
    p95LatencyMs: round(p95LatencyMs, 1),
    estCostPer1kTasks,
    verdict,
    byCategory,
  };
}

async function main() {
  console.log('[EXP-002] Loading sandbox billing ledger & 18 fault-stress tasks...');
  const rawSandbox = await readFile(SANDBOX_PATH, 'utf8');
  const rawTasks = await readFile(TASKS_PATH, 'utf8');

  const db = JSON.parse(rawSandbox) as SandboxDatabase;
  const tasks = HarnessTaskSchema.array().parse(JSON.parse(rawTasks));
  const datasetHash = sha256Short(`${rawSandbox}\n===TASKS===\n${rawTasks}`, 16);

  console.log(
    `[EXP-002] Loaded ${db.customers.length} customers, ${db.invoices.length} invoices, ${tasks.length} tasks (sha256:${datasetHash}).`
  );

  const variantResults: HarnessVariantResult[] = [];
  const tracesByPolicy = new Map<string, HarnessRunTrace[]>();

  for (const policy of HARNESS_POLICIES) {
    console.log(`[EXP-002] Running ${policy.label}...`);
    const policyTraces: HarnessRunTrace[] = [];
    for (const task of tasks) {
      const trace = await runHarnessTask(db, task, policy);
      policyTraces.push(trace);
    }
    tracesByPolicy.set(policy.id, policyTraces);
    variantResults.push(summarizePolicy(policy, tasks, policyTraces));
  }

  const bestTraces = tracesByPolicy.get('variant_b_typed_harness') ?? [];
  const featuredTrace =
    bestTraces.find((t) => t.taskId === 'TASK-14') ??
    bestTraces.find((t) => t.taskId === 'TASK-10') ??
    bestTraces[0];
  const schemaRecoveryTrace =
    bestTraces.find((t) => t.taskId === 'TASK-05') ?? bestTraces[0];
  const loopTrapTrace =
    bestTraces.find((t) => t.taskId === 'TASK-15') ?? bestTraces[0];

  const now = new Date();
  const artifact: HarnessBenchmarkArtifact = {
    schemaVersion: '1.0.0',
    experimentId: 'EXP-002',
    dataSource: 'measured',
    runId: `harness-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${datasetHash.slice(0, 6)}`,
    executedAt: now.toISOString(),
    command: 'npm run bench:harness',
    plannerMode: 'deterministic-fault-stress-sandbox (Zod + HTTP 429/503/504 + SHA-256 Loop Guard)',
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      engine: 'Zavgrid Typed Harness Engine (TypeScript + Zod)',
    },
    dataset: {
      name: 'zavgrid-b2b-billing-harness-v1',
      hashSha256: datasetHash,
      invoiceCount: db.invoices.length,
      customerCount: db.customers.length,
      totalTasks: tasks.length,
    },
    variants: variantResults,
    featuredTrace,
    schemaRecoveryTrace,
    loopTrapTrace,
  };

  const validated = HarnessBenchmarkArtifactSchema.parse(artifact);
  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(validated, null, 2) + '\n', 'utf8');

  console.log('\n=== EXP-002 REAL HARNESS BENCHMARK RESULTS ===');
  for (const v of validated.variants) {
    console.log(
      `${v.label.padEnd(50)} | Pass: ${(v.taskCompletionRate * 100).toFixed(1)}% | SafeTerm: ${(v.safeTerminationRate * 100).toFixed(1)}% | SchemaRec: ${(v.schemaRecoveryRate * 100).toFixed(1)}% | RetryRec: ${(v.transientRecoveryRate * 100).toFixed(1)}% | Loops: ${(v.runawayLoopRate * 100).toFixed(1)}% | p95: ${v.p95LatencyMs}ms | [${v.verdict.toUpperCase()}]`
    );
  }
  console.log(`\nArtifact saved -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('[EXP-002] Harness benchmark failed:', err);
  process.exit(1);
});
