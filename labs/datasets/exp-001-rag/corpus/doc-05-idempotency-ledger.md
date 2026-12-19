# Server-Side Idempotency Ledger Design

## Request Fingerprinting & TTL
Mutating endpoints (`POST /v1/invoices`, `POST /v1/payouts`) accept a client-generated UUIDv4 in the `Idempotency-Key` header. Upon arrival, the API computes a SHA-256 fingerprint of the canonicalized request path and JSON body, then inserts a row into `idempotency_keys` with a `24-hour` TTL.

## Conflict vs Safe Replay (ERR_IDEMPOTENCY_409 & ERR_LOCK_423)
Three outcomes are possible when an existing `Idempotency-Key` is received:
- **Completed + Matching Fingerprint**: The server skips business logic execution and replays the exact stored HTTP status code and response body.
- **Completed + Different Fingerprint**: The server rejects the call with HTTP `409 Conflict` (`ERR_IDEMPOTENCY_409`) because the caller reused a key with altered parameters.
- **In-Flight Request**: If the first request is still executing, concurrent duplicates receive HTTP `423 Locked` (`ERR_LOCK_423`) signaling the caller to retry briefly after backoff.

## Atomic Persistence
Store the idempotency completion state and the primary domain mutation inside the same PostgreSQL transaction so a crash after payment creation can never leave the ledger unmarked.
