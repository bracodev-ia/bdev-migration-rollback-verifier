---
name: bdev-migration-rollback-verifier
description: Verify that database migrations include safe, reversible rollback logic and avoid destructive table operations.
---

# Migration Rollback Verifier

Inspect pending database migrations to ensure safe execution and clean reversibility.

## Workflow
1. Read all new or modified migration files in the database migrations directory.
2. Verify that every schema operation in `up()` has a corresponding inverse in `down()`.
3. Flag destructive operations (`DROP COLUMN`, `TRUNCATE`, non-nullable columns without defaults).
4. Recommend zero-downtime multi-step alternatives where needed.