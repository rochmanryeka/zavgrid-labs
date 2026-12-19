# Hybrid Retrieval: Okapi BM25 & Reciprocal Rank Fusion

## Why Lexical Search Still Matters
Dense semantic embeddings excel at conceptual paraphrasing, yet frequently underperform on exact-token queries such as HTTP status codes, SKU prefixes, database column names, or environment variables. Okapi BM25 (`k1 = 1.2`, `b = 0.75`) ranks documents deterministically by inverse document frequency (IDF) and length-normalized term frequency, giving sharp precision on rare technical identifiers.

## Reciprocal Rank Fusion (RRF) Over Weighted Linear Sum
Combining BM25 scores and cosine similarities with a linear weighted sum (`alpha * cosine + (1 - alpha) * bm25`) is fragile because BM25 scores are unbounded `[0, ∞)` whereas cosine scores cluster narrowly inside `[0.25, 0.88]`.

Reciprocal Rank Fusion eliminates score-scale drift by merging only ordinal ranks:

`RRF(d) = sum(1 / (k + rank_i(d)))` with smoothing constant `k = 60`.

Documents appearing near the top of both lexical and dense lists receive an immediate boost, while exact-match winners missed by embeddings still survive into the reranker candidate pool.
