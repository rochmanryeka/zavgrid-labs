# API Rate Limiting & Quota Headers

## Token Bucket Enforcement
All public REST endpoints enforce a distributed Redis token bucket rate limiter keyed by `organization_id` and route group. Quotas are configured per plan tier:
- `starter`: 60 requests/minute, burst capacity 20.
- `growth`: 300 requests/minute, burst capacity 80.
- `enterprise`: 1,500 requests/minute, burst capacity 300.

## Rate Limit Response Headers & ERR_RATE_429
Every API response includes diagnostic quota headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` (Unix epoch seconds). When a client exhausts its bucket, the gateway rejects the call with HTTP `429 Too Many Requests`, error code `ERR_RATE_429`, and a `Retry-After` header specifying the minimum wait duration in seconds.

## Client Throttling Best Practices
Well-behaved clients should inspect `X-RateLimit-Remaining` proactively and pace batch workers before hitting `0`. When `ERR_RATE_429` occurs, always honor `Retry-After` plus random jitter (100ms–400ms) rather than hammering the endpoint in a tight loop.
