# Two-Stage Retrieval: Cross-Encoder Reranking & Abstention

## Bi-Encoder vs Cross-Encoder Trade-Off
Bi-encoder embedding models encode queries and chunks independently into fixed vectors, enabling millisecond ANN lookups over millions of passages. However, they cannot attend token-by-token between the query and candidate passage.

A cross-encoder reranker (such as `ms-marco-MiniLM-L-6-v2` or `bge-reranker-base`) jointly attends over `[query, passage]` pairs, dramatically improving top-5 precision. Because cross-encoders are computationally heavier, run them only as Stage 2 over the top 12–20 candidates fused by Stage 1 Hybrid RRF.

## Sigmoid Calibration & Abstention Threshold
Raw cross-encoder outputs are unbounded logits. Convert logits into calibrated relevance probabilities using `sigmoid(logit) = 1 / (1 + exp(-logit))`.

Enforce an explicit abstention floor (calibrated against out-of-domain evaluation queries): if the highest-scoring reranked passage falls below the threshold, short-circuit the generation stage and return a grounded "insufficient evidence" response instead of letting the LLM hallucinate.
