# OpenTelemetry Instrumentation for LLM & RAG Pipelines

## Semantic Conventions for GenAI Spans
Every retrieval and model invocation emits structured OpenTelemetry spans following `gen_ai.*` semantic conventions:
- `gen_ai.system` (e.g., `openai`, `google_gemini`, `local_onnx`)
- `gen_ai.request.model`
- `gen_ai.usage.input_tokens` and `gen_ai.usage.output_tokens`
- `rag.retrieval.bm25_ms`, `rag.retrieval.dense_ms`, `rag.rerank.ms`, and `rag.abstention.triggered`

Propagate W3C `traceparent` headers from the incoming HTTP gateway down to background workers so multi-step agent traces stitch cleanly into a single flamegraph.

## PII Redaction Before Span Export
Raw user prompts and retrieved enterprise documents must never be exported unredacted to third-party APM backends. Run a deterministic regex + token scrubber inside the span processor to mask emails, Indonesian `NIK`/`NPWP` numbers, API keys (`zav_live_*`), and bearer tokens prior to OTLP export.
