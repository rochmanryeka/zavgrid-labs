# Webhook Delivery & HMAC Signature Verification

## Transport & Signing Protocol
Zavgrid delivers asynchronous event notifications as UTF-8 JSON payloads over HTTPS POST. Every outbound webhook request includes three mandatory headers: `X-Zavgrid-Event`, `X-Zavgrid-Timestamp`, and `X-Zavgrid-Signature`.

The signature is computed as an HMAC-SHA256 hex digest over the concatenated string `${timestamp}.${rawBody}` using your endpoint's shared signing secret (`whsec_*`). Always verify the signature against the raw request bytes before running any JSON parser, and compare digests using a constant-time equality function such as `crypto.timingSafeEqual`.

## Replay Attack Protection
Receivers must reject any webhook whose `X-Zavgrid-Timestamp` differs from the current UTC epoch time by more than `300` seconds (5 minutes). Rejecting stale timestamps prevents captured payloads from being replayed later by an attacker.

## Delivery Timeouts & Retry Backoff
Receiver endpoints must return an HTTP `2xx` status code within `5000ms`. If the receiver fails to respond in time, the dispatcher records error code `ERR_WEBHOOK_504` and schedules an exponential retry sequence at `1m`, `5m`, `30m`, and `2h`. After 5 total failed attempts, the event transitions to the dead-letter queue (`webhook_dlq`) and triggers a webhook health alert.
