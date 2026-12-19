# Zero-Downtime PostgreSQL Schema Migrations

## Lock Timeout Safety Guard
Every production migration script must begin with `SET lock_timeout = '3s';` and `SET statement_timeout = '30s';`. Without `lock_timeout`, an `ALTER TABLE` waiting for an `ACCESS EXCLUSIVE` lock will queue behind a long-running analytics query and block all incoming application reads and writes behind it, causing an outage.

## Expand-and-Contract Pattern
Never rename or drop a column in a single release while older application containers are still serving traffic. Instead:
1. **Expand**: Add the new column as nullable and deploy dual-write application code.
2. **Backfill**: Populate historical rows in bounded batches (e.g., 2,000 rows per transaction with 50ms sleep) to avoid replication lag and autovacuum starvation.
3. **Index Concurrently**: Create indexes with `CREATE INDEX CONCURRENTLY` outside an explicit transaction block.
4. **Contract**: Switch reads to the new column, then drop the deprecated column in a subsequent release.
