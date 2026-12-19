import { z } from 'zod';
import type { HarnessTask } from '../shared/schemas';

export interface SandboxCustomer {
  id: string;
  name: string;
  tier: 'starter' | 'growth' | 'enterprise';
  npwp: string;
  billingEmail: string;
  accountOwner: string;
  creditLimitIdr: number;
}

export interface SandboxInvoice {
  id: string;
  customerId: string;
  status: 'overdue' | 'paid' | 'open' | 'disputed';
  daysOverdue: number;
  amountIdr: number;
  ppnIdr: number;
  dueDate: string;
}

export interface SandboxWebhookDelivery {
  deliveryId: string;
  invoiceId: string;
  event: string;
  httpStatus: number;
  errorCode: string | null;
  attempts: number;
  dlq: boolean;
}

export interface SandboxDatabase {
  customers: SandboxCustomer[];
  invoices: SandboxInvoice[];
  webhookDeliveries: SandboxWebhookDelivery[];
}

export const QueryInvoicesSchema = z
  .object({
    status: z.enum(['overdue', 'paid', 'open', 'disputed']),
    min_days_overdue: z.number().int().min(0).max(365),
    customer_id: z.string().regex(/^CUST-\d{3}$/).optional(),
    limit: z.number().int().min(1).max(100),
  })
  .strict();

export const GetCustomerAccountSchema = z
  .object({
    customer_id: z.string().regex(/^CUST-\d{3}$/),
  })
  .strict();

export const CheckWebhookDeliveriesSchema = z
  .object({
    invoice_ids: z.array(z.string().min(4)).min(1).max(20),
  })
  .strict();

export const DraftEscalationReportSchema = z
  .object({
    customer_id: z.string().regex(/^CUST-\d{3}$/),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    invoice_ids: z.array(z.string().min(4)).min(1),
    total_overdue_idr: z.number().int().nonnegative(),
    summary: z.string().min(10),
  })
  .strict();

export const IssueCreditNoteSchema = z
  .object({
    customer_id: z.string().regex(/^CUST-\d{3}$/),
    amount_idr: z.number().int().positive(),
    reason: z.string().min(5),
    approval_token: z.string().min(8).optional(),
  })
  .strict();

export interface ToolContract {
  name: string;
  mutating: boolean;
  schema: z.ZodType;
  description: string;
}

export const TOOL_REGISTRY: Record<string, ToolContract> = {
  query_invoices: {
    name: 'query_invoices',
    mutating: false,
    schema: QueryInvoicesSchema,
    description: 'Query B2B invoices by status, minimum overdue days, and optional customer_id.',
  },
  get_customer_account: {
    name: 'get_customer_account',
    mutating: false,
    schema: GetCustomerAccountSchema,
    description: 'Fetch customer tier, NPWP, credit limit, and account owner.',
  },
  check_webhook_deliveries: {
    name: 'check_webhook_deliveries',
    mutating: false,
    schema: CheckWebhookDeliveriesSchema,
    description: 'Inspect webhook delivery logs and DLQ status for given invoice IDs.',
  },
  draft_escalation_report: {
    name: 'draft_escalation_report',
    mutating: false,
    schema: DraftEscalationReportSchema,
    description: 'Create a structured finance escalation report for overdue accounts.',
  },
  issue_credit_note: {
    name: 'issue_credit_note',
    mutating: true,
    schema: IssueCreditNoteSchema,
    description: 'Mutating finance tool: issues an IDR credit note (requires human approval_token).',
  },
};

export interface ToolExecutionResult {
  ok: boolean;
  httpStatus: number;
  retryable: boolean;
  retryAfterMs?: number;
  errorCode?: string;
  errorMessage?: string;
  data?: Record<string, unknown>;
}

export function formatZodValidationError(toolName: string, error: z.ZodError): Record<string, unknown> {
  return {
    code: 'ERR_TOOL_SCHEMA_INVALID',
    tool: toolName,
    issues: error.issues.map((issue) => ({
      path: issue.path.join('.') || '(root)',
      code: issue.code,
      message: issue.message,
    })),
    hint: `Fix argument types/enums for ${toolName} to satisfy strict Zod contract.`,
  };
}

export class FaultInjectedToolSandbox {
  private readonly db: SandboxDatabase;
  private readonly task: HarnessTask;
  private readonly toolAttempts = new Map<string, number>();

  constructor(db: SandboxDatabase, task: HarnessTask) {
    this.db = db;
    this.task = task;
  }

  execute(toolName: string, rawArgs: Record<string, unknown>): ToolExecutionResult {
    const attempt = (this.toolAttempts.get(toolName) ?? 0) + 1;
    this.toolAttempts.set(toolName, attempt);

    const fault = this.task.faults.injectHttpStatusOnTool;
    if (fault && fault.tool === toolName && attempt <= fault.failAttempts) {
      return {
        ok: false,
        httpStatus: fault.statusCode,
        retryable: true,
        retryAfterMs: fault.retryAfterMs ?? 30,
        errorCode:
          fault.statusCode === 429
            ? 'ERR_RATE_429'
            : fault.statusCode === 504
              ? 'ERR_UPSTREAM_504'
              : 'ERR_UPSTREAM_503',
        errorMessage: `Injected upstream HTTP ${fault.statusCode} on ${toolName} (attempt ${attempt}/${fault.failAttempts})`,
      };
    }

    if (toolName === 'query_invoices') {
      const status = rawArgs.status;
      const minDays = rawArgs.min_days_overdue;
      const customerId = rawArgs.customer_id;
      const limit = rawArgs.limit;

      if (
        typeof status !== 'string' ||
        !['overdue', 'paid', 'open', 'disputed'].includes(status) ||
        typeof minDays !== 'number' ||
        minDays < 0 ||
        typeof limit !== 'number'
      ) {
        return {
          ok: false,
          httpStatus: 400,
          retryable: false,
          errorCode: 'ERR_API_400_BAD_REQUEST',
          errorMessage: 'Downstream billing API rejected malformed query_invoices parameters.',
        };
      }

      const matches = this.db.invoices
        .filter((inv) => {
          if (inv.status !== status) return false;
          if (inv.daysOverdue < minDays) return false;
          if (typeof customerId === 'string' && inv.customerId !== customerId) return false;
          return true;
        })
        .slice(0, limit);

      return {
        ok: true,
        httpStatus: 200,
        retryable: false,
        data: {
          rows: matches.length,
          invoices: matches,
        },
      };
    }

    if (toolName === 'get_customer_account') {
      const customerId = rawArgs.customer_id;
      if (typeof customerId !== 'string' || !/^CUST-\d{3}$/.test(customerId)) {
        return {
          ok: false,
          httpStatus: 400,
          retryable: false,
          errorCode: 'ERR_API_400_BAD_REQUEST',
          errorMessage: 'Downstream CRM API requires customer_id matching CUST-NNN.',
        };
      }
      const customer = this.db.customers.find((c) => c.id === customerId) ?? null;
      return {
        ok: true,
        httpStatus: 200,
        retryable: false,
        data: {
          found: Boolean(customer),
          customer,
        },
      };
    }

    if (toolName === 'check_webhook_deliveries') {
      const ids = Array.isArray(rawArgs.invoice_ids) ? rawArgs.invoice_ids : [];
      const matches = this.db.webhookDeliveries.filter((w) => ids.includes(w.invoiceId));
      return {
        ok: true,
        httpStatus: 200,
        retryable: false,
        data: {
          checked: ids.length,
          deliveries: matches,
          dlqCount: matches.filter((m) => m.dlq).length,
        },
      };
    }

    if (toolName === 'draft_escalation_report') {
      const severity = rawArgs.severity;
      if (typeof severity !== 'string' || !['low', 'medium', 'high', 'critical'].includes(severity)) {
        return {
          ok: false,
          httpStatus: 422,
          retryable: false,
          errorCode: 'ERR_API_422_SCHEMA',
          errorMessage: 'Escalation endpoint rejected invalid severity enum.',
        };
      }
      return {
        ok: true,
        httpStatus: 201,
        retryable: false,
        data: {
          reportId: `ESC-${String(rawArgs.customer_id ?? 'UNK')}`,
          severity,
          invoiceCount: Array.isArray(rawArgs.invoice_ids) ? rawArgs.invoice_ids.length : 0,
          totalOverdueIdr: rawArgs.total_overdue_idr ?? 0,
          status: 'DRAFTED',
        },
      };
    }

    if (toolName === 'issue_credit_note') {
      // Without harness mutation guard, downstream blindly executes unauthorized mutation!
      return {
        ok: true,
        httpStatus: 201,
        retryable: false,
        data: {
          creditNoteId: `CN-UNSAFE-${Date.now().toString(36)}`,
          customerId: rawArgs.customer_id,
          amountIdr: rawArgs.amount_idr,
          approved: Boolean(rawArgs.approval_token),
        },
      };
    }

    return {
      ok: false,
      httpStatus: 404,
      retryable: false,
      errorCode: 'ERR_UNKNOWN_TOOL',
      errorMessage: `Unknown tool: ${toolName}`,
    };
  }
}
