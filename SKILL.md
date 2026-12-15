---
name: bdev-migration-rollback-verifier
description: Verify that database migrations include safe, reversible rollback logic and avoid destructive table operations.
metadata:
  version: "0.0.3"
  triggers:
    - "verify migration rollback"
    - "check migration safety"
    - "audit migration down"
    - "migration rollback check"
    - "destructive migration warning"
  frameworks:
    - laravel
    - knex
    - prisma
    - typeorm
    - alembic
  requires:
    - read-only-access
  mode: inspection
---

# Migration Rollback Verifier

Inspect pending database migrations to ensure safe execution and clean reversibility.

## Workflow

1. Read all new or modified migration files in the database migrations directory.
2. Detect the migration framework (Laravel, Knex, Prisma, TypeORM, Alembic, Sequelize, Flyway, Django) automatically from the file content.
3. Verify that every schema operation in `up()` has a corresponding inverse in `down()`.
4. For Prisma and Flyway, resolve the external rollback script (`down.sql`, `rollback.sql`, `U<version>__*.sql`) when present; otherwise report `NO_NATIVE_ROLLBACK` once instead of one issue per operation.
5. Flag destructive operations (`DROP COLUMN`, `TRUNCATE`, non-nullable columns without defaults).
6. Recommend zero-downtime multi-step alternatives where needed.
7. Exit with appropriate code: `0` = success, `1` = errors/warnings found.

## Guardrails

### Hard Boundaries (Never Do)
- **Never modify or delete any migration file** — this tool only reads and reports.
- **Never attempt database connections** — all analysis is static/syntax-based.
- **Never read `.env` or secret files** — only parse migration source code.
- **Never assume migration will run in production** — verify locally first.
- **Never ignore warnings** — treat them as potential deploy blockers.

### Safety Checks
- Fail if `maxIssues` threshold exceeded
- Fail if any `error` severity issue found
- Warn on destructive operations but don't block unless `failOnWarning` enabled
- Limit file size and directory scan depth to prevent resource exhaustion

### Input Validation
- Reject non-existent files with clear error
- Reject files exceeding `maxFileSize` (default: 1MB)
- Limit `maxFilesPerDirectory` scan to prevent DoS

## Verification

**Pass conditions:**
- Exit code `0` AND `isValid: true` for all files
- No `error` severity issues in results
- All `up()` operations have corresponding `down()` inverses

**Fail conditions:**
- Exit code `1` if any `error` found
- Exit code `1` if `failOnWarning` enabled and warnings exist
- Throws on: invalid input, framework detection failure, parsing errors

**CLI options:**
- `--strict`, `-s` — treat warnings as errors
- `--json`, `-j` — JSON output
- `--verbose`, `-v` — error codes and stack traces
- `--help`, `-h`, `--version`, `-V` — help and version

**Output structure:**
```json
{
  "isValid": true,
  "file": { "filePath", "fileName", "framework", "operations": [], "rollbackOperations": [] },
  "issues": [{ "severity", "code", "message", "suggestedFix" }],
  "summary": { "totalOperations", "totalRollbackOperations", "errors", "warnings", "info" }
}
```

## Evaluation

See [evals/evals.json](./evals/evals.json) for benchmark scenarios.

## Examples

```bash
# Verify single migration
npx bdev-migration-rollback-verifier ./migrations/2024_01_01_create_users.php

# Verify entire directory
npx bdev-migration-rollback-verifier ./database/migrations

# Strict mode (fail on warnings)
npx bdev-migration-rollback-verifier ./migrations --strict

# JSON output for CI
npx bdev-migration-rollback-verifier ./migrations --json
```