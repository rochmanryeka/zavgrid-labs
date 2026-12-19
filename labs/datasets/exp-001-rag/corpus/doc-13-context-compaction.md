# Context Compaction for Long-Running Agent Sessions

## Why Naive Sliding Windows Fail
Dropping the oldest messages once a conversation crosses a token limit causes catastrophic "constraint amnesia": early user specifications, currency formatting rules, or forbidden tool lists disappear silently after 15–20 turns.

## Structured Fact Ledger & Compaction Trigger
Trigger context compaction deterministically when cumulative conversation tokens reach `70%` of the target context budget (for example, `28,000` tokens on a `40,000`-token budget). Rather than summarizing everything into loose prose, extract two distinct artifacts:
- **Pinned Fact Ledger (JSON)**: Immutable user constraints, resolved entity IDs, approved decisions, and active error codes.
- **Rolling Narrative Summary**: Compact summary of completed sub-tasks, keeping the most recent 6 raw turns verbatim for immediate continuity.
