# Post-Mortem INC-2026-0814: Webhook Retry Queue Stall

## Incident Summary
On August 14, 2026 (`INC-2026-0814`), outbound webhook delivery latency spiked from 420ms to over 18 minutes for 27 minutes across the `ap-southeast-1` worker pool. Zero events were lost, but 14,200 `invoice.paid` notifications were delayed.

## Root Cause Analysis
The BullMQ scheduler polled PostgreSQL every 2 seconds using `SELECT id FROM webhook_deliveries WHERE status = 'retry_scheduled' AND next_retry_at <= NOW() ORDER BY next_retry_at LIMIT 500`. After the table crossed 4.8 million rows, PostgreSQL abandoned the single-column `status` index and fell back to a sequential scan taking 9.4 seconds per poll, starving worker connections.

## Remediation & Preventive Guardrails
1. Added a partial composite index online via `CREATE INDEX CONCURRENTLY idx_webhook_retry_due ON webhook_deliveries (next_retry_at) WHERE status = 'retry_scheduled'`.
2. Replayed stranded events from `webhook_dlq` using `scripts/replay-dlq.ts --batch-size=250`.
3. Added a Datadog/OTel alert firing whenever `webhook_queue_oldest_age_seconds > 60`.
