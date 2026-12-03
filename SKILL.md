---
name: bdev-migration-rollback-verifier
description: Verify that database migrations include safe, reversible rollback logic and avoid destructive table operations.
metadata:
  version: "0.0.2"
  triggers:
    - "verify migration rollback"
    - "check migration safety"
    - "audit migration down"
  frameworks:
    - laravel
    - knex
    - prisma
    - typeorm
    - alembic
---

# Migration Rollback Verifier

Inspect pending database migrations to ensure safe execution and clean reversibility.

## Workflow

1. Read all new or modified migration files in the database migrations directory.
2. Detect the migration framework (Laravel, Knex, Prisma, TypeORM, Alembic) automatically.
3. Verify that every schema operation in `up()` has a corresponding inverse in `down()`.
4. Flag destructive operations (`DROP COLUMN`, `TRUNCATE`, non-nullable columns without defaults).
5. Recommend zero-downtime multi-step alternatives where needed.

## Guardrails

- **Never modify or delete any migration file** — this tool only reads and reports.
- **Never attempt database connections** — all analysis is static/syntax-based.
- **Never read `.env` or secret files** — only parse migration source code.

## Verification

After running, verify completion by checking:
- Exit code `0` = all migrations verified successfully
- Exit code `1` = errors or warnings found (check output)
- Output includes per-file results with `isValid: true/false`
- Each issue includes `severity` (error/warning/info), `code`, and `suggestedFix` when available

## Evaluation

See [evals/evals.json](./evals/evals.json) for benchmark scenarios.