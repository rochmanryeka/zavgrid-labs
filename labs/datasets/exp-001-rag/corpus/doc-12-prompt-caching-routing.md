# Prompt Caching & Complexity-Based Model Routing

## Maximizing KV Prefix Cache Hits
Modern LLM APIs discount cached input tokens by 50%–90%, but only when the leading prompt prefix matches byte-for-byte. Always structure prompts in strict stability order:
1. Static system instructions and domain policy (changes weekly).
2. Tool JSON schemas in deterministic alphabetical key order.
3. Shared few-shot examples or static document reference blocks.
4. Dynamic per-request timestamp, user ID, and live query placed strictly at the end.

Never inject `new Date().toISOString()` at line 1 of the system prompt—doing so invalidates the entire prefix cache on every single call.

## Deterministic Tiered Model Routing
Route incoming requests before invoking a frontier model: use lightweight models (`gemini-2.5-flash` or `gpt-4o-mini`) for single-document extraction, classification, and formatting tasks, and escalate only multi-hop synthesis or low-confidence cases to a higher-reasoning tier.
