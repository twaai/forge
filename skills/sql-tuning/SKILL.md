---
name: SQL Tuning
description: Diagnose and fix slow SQL queries, indexes and query plans. Use when asked to speed up a query, reduce database latency, or review an EXPLAIN plan.
---

# SQL Tuning

Find the plan before touching the SQL. A guess costs hours.

## Workflow

1. **Measure.** Get the real numbers: `EXPLAIN (ANALYZE, BUFFERS)` on
   PostgreSQL, `EXPLAIN ANALYZE` on MySQL, the execution plan on SQLite.
   Rows returned, rows scanned, time, and where the time went.
2. **Find the gap.** Rows scanned ≫ rows returned means the index is not used
   or does not cover. One slow row in the plan means the sorting or hashing
   spills to disk.
3. **Fix the cause**, in this order of impact:
   - missing or wrong index on the filter and join columns
   - a join on an unindexed foreign key
   - `SELECT *` pulling wide rows or blobs
   - `OFFSET` pagination scanning skipped rows
   - a function wrapped around an indexed column (`WHERE date(created_at) = ...`)
   - a correlated subquery in the `SELECT` list
   - a `LIKE '%x%'` that cannot use an index
4. **Re-measure** with the same query and the same data volume.

## Index rules

- One index per query pattern, not per column. Composite index order:
  equality columns first, then the range column, then the sort column.
- Partial indexes for hot subsets (`WHERE deleted_at IS NULL`).
- Covering indexes (`INCLUDE (...)`) to avoid the heap fetch.
- Every index costs writes and storage. An unused index is pure cost.
- On a write-heavy table, keep the index count low.

## Rules

- Never rewrite a query without the plan before and after.
- Do not add an index that duplicates an existing one.
- Beware `LIKE 'prefix%'` vs `LIKE '%suffix'`: only the first can use a
  btree; the second needs a trigram or full-text index.
- Do not silently change semantics to gain speed (`DISTINCT`, `NOT EXISTS`
  instead of `NOT IN` changes NULL handling — say so).

## Output

The plan summary (before and after), the exact SQL or DDL change, the measured
improvement, and the write cost you accepted.
