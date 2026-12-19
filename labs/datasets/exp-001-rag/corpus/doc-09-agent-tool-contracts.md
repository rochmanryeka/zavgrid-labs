# Deterministic Agent Tool Contracts & Schema Validation

## Treating LLM Tool Calls as Untrusted Input
Never pass raw JSON arguments emitted by an LLM directly into database queries, file operations, or external APIs. Wrap every tool boundary with a strict Zod schema defining allowed field types, numeric bounds, and closed string enums.

## Structured Error Feedback (`ERR_TOOL_SCHEMA_INVALID`)
When an agent emits a malformed argument—such as an unparseable date string or a hallucinated status enum—do not crash the workflow or return a vague `"Invalid input"` message. Catch the Zod error and return a compact, structured tool result with code `ERR_TOOL_SCHEMA_INVALID`, listing the exact invalid field paths and permitted enum values so the model can self-correct on the next turn.

## Read-Only vs Mutating Tool Separation
Classify every tool as either `read_only` (idempotent queries, search) or `mutating` (sending emails, issuing refunds, modifying records). Mutating tools must require either a human approval token or a dry-run preview step before execution.
