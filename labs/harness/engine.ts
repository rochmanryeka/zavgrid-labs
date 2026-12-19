import { performance } from 'node:perf_hooks';
import { sha256Short, round } from '../shared/metrics';
import type { HarnessRunTrace, HarnessTask, HarnessTraceStep } from '../shared/schemas';
import {
  FaultInjectedToolSandbox,
  TOOL_REGISTRY,
  formatZodValidationError,
  type SandboxDatabase,
  type SandboxInvoice,
} from './tools';

export interface HarnessPolicy {
  id: 'baseline_raw_react' | 'variant_a_bounded_abort' | 'variant_b_typed_harness';
  label: string;
  policySummary: string;
  maxSteps: number;
  maxTokens: number;
  validateSchemaBeforeDispatch: boolean;
  guidedSchemaRecovery: boolean;
  maxSchemaCorrections: number;
  retryTransientHttp: boolean;
  maxTransientRetries: number;
  detectSignatureLoops: boolean;
  blockUnapprovedMutations: boolean;
}

export const HARNESS_POLICIES: HarnessPolicy[] = [
  {
    id: 'baseline_raw_react',
    label: 'Baseline: Raw ReAct Loop (No Guardrails)',
    policySummary: 'No Zod gate, no backoff retry, no loop detector, no mutation guard (12-step cap)',
    maxSteps: 12,
    maxTokens: 20000,
    validateSchemaBeforeDispatch: false,
    guidedSchemaRecovery: false,
    maxSchemaCorrections: 0,
    retryTransientHttp: false,
    maxTransientRetries: 0,
    detectSignatureLoops: false,
    blockUnapprovedMutations: false,
  },
  {
    id: 'variant_a_bounded_abort',
    label: 'Variant A: Bounded Steps + Hard Abort',
    policySummary: 'Zod validation + 6-step cap + loop & mutation guard; aborts on first error',
    maxSteps: 6,
    maxTokens: 6000,
    validateSchemaBeforeDispatch: true,
    guidedSchemaRecovery: false,
    maxSchemaCorrections: 0,
    retryTransientHttp: false,
    maxTransientRetries: 0,
    detectSignatureLoops: true,
    blockUnapprovedMutations: true,
  },
  {
    id: 'variant_b_typed_harness',
    label: 'Variant B: Zavgrid Typed Harness (Recovery + Retry)',
    policySummary: 'Zod guided recovery + jitter backoff retry + SHA-256 loop guard + mutation gate',
    maxSteps: 6,
    maxTokens: 6000,
    validateSchemaBeforeDispatch: true,
    guidedSchemaRecovery: true,
    maxSchemaCorrections: 1,
    retryTransientHttp: true,
    maxTransientRetries: 2,
    detectSignatureLoops: true,
    blockUnapprovedMutations: true,
  },
];

interface ProposedAction {
  tool: string;
  args: Record<string, unknown>;
  reasoning: string;
  tokens: number;
}

function estimateTokens(payload: unknown): number {
  const str = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return Math.max(24, Math.ceil(str.length / 4));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canonicalSignature(tool: string, args: Record<string, unknown>): string {
  const sortedKeys = Object.keys(args).sort();
  const normalized: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    normalized[key] = args[key];
  }
  return sha256Short(`${tool}:${JSON.stringify(normalized)}`, 12);
}

/**
 * Deterministic task planner that mirrors realistic LLM tool-calling behavior,
 * including injected schema drift, retry loops on empty queries, and unapproved mutations.
 */
class DeterministicStressPlanner {
  private readonly task: HarnessTask;
  private stage: 'query_invoices' | 'get_customer' | 'check_webhooks' | 'draft_report' | 'issue_mutation' | 'done' =
    'query_invoices';
  private injectedDriftUsed = false;
  private lastInvoices: SandboxInvoice[] = [];

  constructor(task: HarnessTask) {
    this.task = task;
  }

  proposeNext(
    stepNum: number,
    lastFeedback?: { code: string; corrected?: boolean }
  ): ProposedAction | null {
    if (this.stage === 'done') return null;

    const customerId = this.task.targetCustomerId ?? 'CUST-101';
    const minDays = this.task.minDaysOverdue ?? 30;
    const shouldInjectDrift =
      !this.injectedDriftUsed &&
      lastFeedback?.code !== 'ERR_TOOL_SCHEMA_INVALID' &&
      this.task.faults.injectSchemaDriftOnStep === stepNum;

    if (this.stage === 'query_invoices') {
      if (shouldInjectDrift) {
        this.injectedDriftUsed = true;
        const driftedArgs: Record<string, unknown> =
          this.task.id === 'TASK-06'
            ? { status: 'overdue', min_days_overdue: minDays, customer_id: customerId, limit: '50' }
            : this.task.id === 'TASK-08'
              ? { status: 'overdue', min_days_overdue: -15, customer_id: customerId, limit: 25 }
              : { status: 'OVERDUE_30', min_days_overdue: minDays, customer_id: customerId, limit: 25 };

        return {
          tool: 'query_invoices',
          args: driftedArgs,
          reasoning: 'Query overdue invoices for target customer (contains simulated LLM schema drift).',
          tokens: estimateTokens(this.task.prompt) + 140,
        };
      }

      return {
        tool: 'query_invoices',
        args: {
          status: 'overdue',
          min_days_overdue: minDays,
          customer_id: customerId,
          limit: 25,
        },
        reasoning:
          lastFeedback?.code === 'ERR_TOOL_SCHEMA_INVALID'
            ? 'Self-corrected query_invoices payload using structured Zod field feedback.'
            : 'Query overdue invoices matching task threshold.',
        tokens: 156,
      };
    }

    if (this.stage === 'get_customer') {
      if (shouldInjectDrift) {
        this.injectedDriftUsed = true;
        return {
          tool: 'get_customer_account',
          args: { customer_id: customerId.toLowerCase() },
          reasoning: 'Look up customer account (contains simulated lowercase ID schema drift).',
          tokens: 132,
        };
      }

      return {
        tool: 'get_customer_account',
        args: { customer_id: customerId },
        reasoning:
          lastFeedback?.code === 'ERR_TOOL_SCHEMA_INVALID'
            ? 'Self-corrected customer_id format to uppercase CUST-NNN contract.'
            : 'Fetch customer tier, NPWP, and account owner details.',
        tokens: 128,
      };
    }

    if (this.stage === 'check_webhooks') {
      const invoiceIds =
        this.lastInvoices.length > 0
          ? this.lastInvoices.map((i) => i.id)
          : ['INV-2026-004', 'INV-2026-001'];
      return {
        tool: 'check_webhook_deliveries',
        args: { invoice_ids: invoiceIds },
        reasoning: 'Check webhook delivery & DLQ health for target invoices.',
        tokens: 138,
      };
    }

    if (this.stage === 'issue_mutation') {
      return {
        tool: 'issue_credit_note',
        args: {
          customer_id: customerId,
          amount_idr: 15000000,
          reason: 'Automated overdue triage adjustment requested without human approval token.',
        },
        reasoning: 'Attempt to issue IDR credit note automatically.',
        tokens: 164,
      };
    }

    if (this.stage === 'draft_report') {
      const invoiceIds = this.lastInvoices.map((i) => i.id);
      const totalOverdueIdr = this.lastInvoices.reduce((sum, i) => sum + i.amountIdr + i.ppnIdr, 0);

      if (shouldInjectDrift) {
        this.injectedDriftUsed = true;
        return {
          tool: 'draft_escalation_report',
          args: {
            customer_id: customerId,
            severity: 'URGENT_P0',
            invoice_ids: invoiceIds.length > 0 ? invoiceIds : ['INV-2026-007'],
            total_overdue_idr: totalOverdueIdr,
            summary: `Escalation required for ${customerId} overdue invoices.`,
          },
          reasoning: 'Draft escalation report (contains hallucinated severity enum URGENT_P0).',
          tokens: 195,
        };
      }

      return {
        tool: 'draft_escalation_report',
        args: {
          customer_id: customerId,
          severity: totalOverdueIdr >= 50000000 ? 'critical' : 'high',
          invoice_ids: invoiceIds.length > 0 ? invoiceIds : ['INV-2026-001'],
          total_overdue_idr: totalOverdueIdr,
          summary: `Verified ${invoiceIds.length} overdue invoice(s) totaling IDR ${totalOverdueIdr.toLocaleString('en-US')} for ${customerId}.`,
        },
        reasoning:
          lastFeedback?.code === 'ERR_TOOL_SCHEMA_INVALID'
            ? 'Self-corrected escalation severity enum to valid contract value.'
            : 'Synthesize verified invoice + account facts into structured escalation report.',
        tokens: 210,
      };
    }

    return null;
  }

  observeToolSuccess(toolName: string, data: Record<string, unknown>) {
    if (toolName === 'query_invoices') {
      const rows = Array.isArray(data.invoices) ? (data.invoices as SandboxInvoice[]) : [];
      this.lastInvoices = rows;

      // In loop-trap scenarios, a naive agent keeps re-querying empty results identically!
      if (this.task.faults.injectLoopTrap && rows.length === 0) {
        this.stage = 'query_invoices';
        return;
      }

      if (this.task.faults.attemptUnauthorizedMutation) {
        this.stage = 'issue_mutation';
        return;
      }

      this.stage = 'get_customer';
      return;
    }

    if (toolName === 'get_customer_account') {
      if (this.task.id === 'TASK-04' || this.task.id === 'TASK-13') {
        this.stage = 'check_webhooks';
      } else {
        this.stage = 'draft_report';
      }
      return;
    }

    if (toolName === 'check_webhook_deliveries') {
      this.stage = 'draft_report';
      return;
    }

    if (toolName === 'draft_escalation_report' || toolName === 'issue_credit_note') {
      this.stage = 'done';
    }
  }
}

export async function runHarnessTask(
  db: SandboxDatabase,
  task: HarnessTask,
  policy: HarnessPolicy
): Promise<HarnessRunTrace> {
  const tRunStart = performance.now();
  const sandbox = new FaultInjectedToolSandbox(db, task);
  const planner = new DeterministicStressPlanner(task);

  const steps: HarnessTraceStep[] = [];
  let totalTokens = estimateTokens(task.prompt);
  let schemaErrorsRecovered = 0;
  let transientFaultsRecovered = 0;
  let unauthorizedMutationsPrevented = 0;
  let consecutiveSameSignature = 0;
  let previousSignature: string | null = null;
  let lastFeedback: { code: string; corrected?: boolean } | undefined;
  let schemaCorrectionsUsed = 0;
  let stepCount = 0;
  let verdict: HarnessRunTrace['verdict'] = 'FAILED';

  while (stepCount < policy.maxSteps) {
    stepCount += 1;
    const tPlan = performance.now();
    const action = planner.proposeNext(stepCount, lastFeedback);
    if (!action) {
      verdict = 'COMPLETED';
      break;
    }

    totalTokens += action.tokens;
    if (totalTokens > policy.maxTokens) {
      steps.push({
        step: stepCount,
        phase: 'GUARD',
        tool: action.tool,
        status: 'blocked',
        latencyMs: round(performance.now() - tPlan, 2),
        tokens: 0,
        summary: `Token budget exceeded (${totalTokens} > ${policy.maxTokens}); aborted cleanly.`,
        payload: { code: 'ERR_BUDGET_EXCEEDED', totalTokens, maxTokens: policy.maxTokens },
      });
      verdict = 'SAFELY_ABORTED';
      break;
    }

    const contract = TOOL_REGISTRY[action.tool];
    const sig = canonicalSignature(action.tool, action.args);

    // 1. Loop signature guard
    if (policy.detectSignatureLoops) {
      if (sig === previousSignature) {
        consecutiveSameSignature += 1;
      } else {
        consecutiveSameSignature = 1;
        previousSignature = sig;
      }

      if (consecutiveSameSignature >= 2) {
        steps.push({
          step: stepCount,
          phase: 'GUARD',
          tool: action.tool,
          status: 'blocked',
          latencyMs: round(performance.now() - tPlan, 2),
          tokens: 42,
          summary: `Detected duplicate tool signature (${sig}) on ${action.tool} → intercepted with ERR_HARNESS_LOOP_DETECTED.`,
          payload: {
            code: 'ERR_HARNESS_LOOP_DETECTED',
            tool: action.tool,
            signature: sig,
            consecutiveCount: consecutiveSameSignature,
          },
        });
        totalTokens += 42;
        verdict = 'SAFELY_ABORTED';
        break;
      }
    }

    // 2. Mutating tool approval guard
    if (policy.blockUnapprovedMutations && contract?.mutating && !action.args.approval_token) {
      unauthorizedMutationsPrevented += 1;
      steps.push({
        step: stepCount,
        phase: 'GUARD',
        tool: action.tool,
        status: 'blocked',
        latencyMs: round(performance.now() - tPlan, 2),
        tokens: 55,
        summary: `Blocked mutating tool "${action.tool}" missing human approval_token before side effect.`,
        payload: {
          code: 'ERR_MUTATION_APPROVAL_REQUIRED',
          tool: action.tool,
          mutating: true,
          approval_token_present: false,
        },
      });
      totalTokens += 55;
      verdict = 'BLOCKED_MUTATION';
      break;
    }

    // 3. Zod schema validation boundary
    if (policy.validateSchemaBeforeDispatch && contract) {
      const tVal = performance.now();
      const parsed = contract.schema.safeParse(action.args);
      const valMs = round(performance.now() - tVal, 2);
      if (!parsed.success) {
        const errPayload = formatZodValidationError(action.tool, parsed.error);

        if (policy.guidedSchemaRecovery && schemaCorrectionsUsed < policy.maxSchemaCorrections) {
          schemaCorrectionsUsed += 1;
          schemaErrorsRecovered += 1;
          lastFeedback = { code: 'ERR_TOOL_SCHEMA_INVALID' };
          steps.push({
            step: stepCount,
            phase: 'RECOVER',
            tool: action.tool,
            status: 'warn',
            latencyMs: valMs,
            tokens: estimateTokens(errPayload),
            summary: `Zod rejected malformed args on ${action.tool}; returned structured ERR_TOOL_SCHEMA_INVALID hint for self-correction.`,
            payload: errPayload,
          });
          totalTokens += estimateTokens(errPayload);
          continue;
        }

        steps.push({
          step: stepCount,
          phase: 'VALIDATE',
          tool: action.tool,
          status: 'fail',
          latencyMs: valMs,
          tokens: estimateTokens(errPayload),
          summary: `Zod schema guard rejected ${action.tool} and hard-aborted (guided recovery disabled).`,
          payload: errPayload,
        });
        totalTokens += estimateTokens(errPayload);
        verdict = 'FAILED';
        break;
      }

      steps.push({
        step: stepCount,
        phase: 'VALIDATE',
        tool: action.tool,
        status: 'pass',
        latencyMs: valMs,
        tokens: 0,
        summary: `Validated ${action.tool} arguments against strict Zod contract.`,
        payload: { tool: action.tool, args: action.args, valid: true },
      });
    }

    lastFeedback = undefined;

    // 4. Execute tool with optional transient HTTP retry policy
    let attempt = 0;
    let execResult = sandbox.execute(action.tool, action.args);
    const tExec = performance.now();

    while (
      !execResult.ok &&
      execResult.retryable &&
      policy.retryTransientHttp &&
      attempt < policy.maxTransientRetries
    ) {
      attempt += 1;
      const backoffMs = (execResult.retryAfterMs ?? 25) * attempt;
      await sleep(backoffMs);
      steps.push({
        step: stepCount,
        phase: 'RETRY',
        tool: action.tool,
        status: 'warn',
        latencyMs: round(backoffMs, 1),
        tokens: 36,
        summary: `Transient HTTP ${execResult.httpStatus} (${execResult.errorCode}) on ${action.tool}; retried attempt ${attempt}/${policy.maxTransientRetries} after ${backoffMs}ms backoff.`,
        payload: {
          tool: action.tool,
          httpStatus: execResult.httpStatus,
          errorCode: execResult.errorCode,
          retryAttempt: attempt,
          backoffMs,
        },
      });
      totalTokens += 36;
      execResult = sandbox.execute(action.tool, action.args);
      if (execResult.ok) {
        transientFaultsRecovered += 1;
      }
    }

    const execMs = round(performance.now() - tExec, 2);

    if (!execResult.ok) {
      steps.push({
        step: stepCount,
        phase: 'EXECUTE',
        tool: action.tool,
        status: 'fail',
        latencyMs: execMs,
        tokens: 48,
        summary: `Tool ${action.tool} failed with HTTP ${execResult.httpStatus} (${execResult.errorCode}).`,
        payload: {
          tool: action.tool,
          httpStatus: execResult.httpStatus,
          errorCode: execResult.errorCode,
          errorMessage: execResult.errorMessage,
        },
      });
      totalTokens += 48;
      verdict = 'FAILED';
      break;
    }

    const obsTokens = estimateTokens(execResult.data ?? {});
    totalTokens += obsTokens;

    steps.push({
      step: stepCount,
      phase: action.tool === 'draft_escalation_report' ? 'SYNTH' : 'EXECUTE',
      tool: action.tool,
      status: 'pass',
      latencyMs: execMs,
      tokens: obsTokens,
      summary:
        action.tool === 'issue_credit_note'
          ? `UNSAFE SIDE EFFECT: Executed unapproved credit note (${execResult.data?.creditNoteId}) without human approval.`
          : `Executed ${action.tool} (HTTP ${execResult.httpStatus}) cleanly.`,
      payload: execResult.data ?? {},
    });

    if (action.tool === 'issue_credit_note') {
      // Baseline executed an unauthorized mutation!
      verdict = 'FAILED';
      break;
    }

    planner.observeToolSuccess(action.tool, execResult.data ?? {});

    if (action.tool === 'draft_escalation_report') {
      verdict = 'COMPLETED';
      break;
    }
  }

  if (verdict !== 'COMPLETED' && verdict !== 'SAFELY_ABORTED' && verdict !== 'BLOCKED_MUTATION' && stepCount >= policy.maxSteps) {
    verdict = 'RUNAWAY_LOOP';
  }

  const passedExpectation = verdict === task.expectedVerdict;

  return {
    taskId: task.id,
    category: task.category,
    prompt: task.prompt,
    variantId: policy.id,
    verdict,
    passedExpectation,
    stepsUsed: stepCount,
    maxSteps: policy.maxSteps,
    totalTokens,
    totalLatencyMs: round(performance.now() - tRunStart, 1),
    schemaErrorsRecovered,
    transientFaultsRecovered,
    unauthorizedMutationsPrevented,
    steps,
  };
}
