# Bounded Agent Execution Envelopes & Loop Detection

## Hard Caps Enforced in Code
Prompt instructions like "do not get stuck in a loop" are probabilistic hints, not engineering guarantees. Every production agent harness must enforce deterministic hard limits in runtime code:
- `maxSteps = 8` tool-call turns per task.
- `maxTotalTokens = 12000` cumulative input + output tokens.
- `wallClockTimeoutMs = 25000` overall execution deadline.

## Tool-Call Signature Loop Detection (`ERR_HARNESS_LOOP_DETECTED`)
A common agent failure mode is repeatedly invoking the same tool with identical arguments after receiving an empty result. Compute a SHA-256 signature of `(toolName, canonicalArgs)` on each turn. If the identical signature appears twice consecutively, intercept the call, inject `ERR_HARNESS_LOOP_DETECTED`, and force the agent to either change strategy or terminate cleanly with a partial diagnostic report.
