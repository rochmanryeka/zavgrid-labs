# Authentication, Short-Lived JWTs & JWKS Key Rotation

## Token Lifetimes & Signing Algorithms
Zavgrid APIs issue RS256-signed JSON Web Tokens with a strict `15-minute` access token lifetime and rotating opaque refresh tokens valid for `14 days`. Every JWT header includes a Key ID (`kid`) referencing the active public key published at `/.well-known/jwks.json`.

## Handling ERR_AUTH_KID_MISMATCH During Key Rotation
Signing keys rotate automatically every 30 days with a 48-hour overlap window where both the previous and newly generated keys remain valid. Services that cache JWKS responses indefinitely without a fallback refresh will fail signature validation with `ERR_AUTH_KID_MISMATCH` immediately after rotation.

Implement a cache-miss refresh policy: when an incoming JWT presents an unknown `kid`, trigger a single coalesced background fetch to `/.well-known/jwks.json` (rate-limited to once per 30 seconds) before rejecting the token with HTTP `401`.

## Refresh Token Reuse Detection
Each refresh token belongs to a session family stored in Redis. If an already-rotated refresh token is presented a second time, the authorization server assumes token theft, revokes the entire session family immediately, and emits audit event `auth.session.compromised`.
