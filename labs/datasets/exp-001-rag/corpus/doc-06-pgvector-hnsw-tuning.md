# PostgreSQL pgvector HNSW Indexing & Filtered Search

## Index Creation Parameters
For dense embedding retrieval in PostgreSQL using `pgvector`, use an HNSW index with cosine distance (`vector_cosine_ops`) rather than IVFFlat when dataset size grows dynamically without scheduled re-training:

```sql
CREATE INDEX CONCURRENTLY idx_chunks_embedding_hnsw
ON document_chunks USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 128);
```

At query time, set `SET LOCAL hnsw.ef_search = 80;` inside the retrieval transaction to balance recall and p95 query latency under 25ms on collections up to 1 million chunks.

## Metadata Filtering Pitfall & Iterative Scans
A classic failure mode in `pgvector` occurs when combining `WHERE tenant_id = $1 AND status = 'active'` with `ORDER BY embedding <=> $2 LIMIT 10`. If the filtered tenant owns only 1% of rows, a standard HNSW scan may inspect `ef_search` candidates and return fewer than 10 matching rows.

Enable `SET LOCAL hnsw.iterative_scan = strict_order;` (available in `pgvector 0.8+`) or partition large tables by `tenant_id` so filtered vector queries never suffer silent recall collapse.
