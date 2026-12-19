# Troubleshooting HTTP 422 on invoice.paid Webhooks

## Root Cause of ERR_WEBHOOK_422
When an `invoice.paid` webhook retry returns HTTP `422 Unprocessable Entity` (`ERR_WEBHOOK_422`), the failure is almost always triggered by one of two integration issues:

1. **Strict Schema Drift (`tax_breakdown_idr`)**: Starting in API version `2026-04`, the `invoice.paid` payload includes a nested `tax_breakdown_idr` object containing `dpp_amount`, `ppn_rate`, and `ppn_amount`. Receivers running strict Zod schemas with `.strict()` reject unknown keys with HTTP 422.
2. **Idempotency-Key Collision on Retry**: If the receiver stores incoming `X-Zavgrid-Delivery-Id` or `Idempotency-Key` values in a unique database column and treats duplicate deliveries as a validation error instead of returning `200 OK`, every retry after a transient timeout will fail with `422`.

## Mitigation & Version Pinning
To resolve schema drift without breaking production billing handlers, either pin the webhook endpoint header `X-Zavgrid-Api-Version: 2025-11` in the dashboard or update your Zod validator to use `.passthrough()` / explicit optional handling for `tax_breakdown_idr`. For duplicate deliveries, treat an already-processed `delivery_id` as an idempotent no-op and immediately respond with `200 OK`.
