# TypeScript SDK Retry Semantics & Circuit Breaker

## Retryable vs Non-Retryable HTTP Statuses
The official Zavgrid TypeScript SDK automatically retries transient transport errors and only the following HTTP status codes: `408 Request Timeout`, `429 Too Many Requests`, `502 Bad Gateway`, `503 Service Unavailable`, and `504 Gateway Timeout`. Client errors such as `400`, `401`, `403`, `404`, and `422` are treated as terminal and never retried.

## Full Jitter Backoff & Idempotency Requirement
Backoff waits use the Full Jitter formula: `sleep = random(0, min(capMs, baseMs * 2^attempt))` with `baseMs = 250` and `capMs = 8000`. The SDK refuses to automatically retry mutating `POST` requests unless an `Idempotency-Key` header is explicitly supplied, preventing duplicate billing charges during network blips.

## Circuit Breaker State Machine
When consecutive upstream `5xx` failures exceed `5` within a 30-second window, the SDK trips the circuit breaker to `OPEN` for `15s`, failing fast with `ERR_SDK_CIRCUIT_OPEN` before probing upstream health in `HALF_OPEN` state.
