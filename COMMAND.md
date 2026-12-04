---
name: bdev-migration-rollback-verifier
description: Check database migrations for valid rollback paths and destructive schema operations.
version: "0.0.3"
trigger: bdev:migration-rollback
---

# Migration Rollback Verifier

Verify database migrations have proper rollback paths and detect destructive operations.

## Usage

```bash
$bdev:migration-rollback <path> [--strict]
```

## Arguments

- `path` — Migration file or directory to verify (required)
- `--strict` — Treat warnings as errors (optional)

## Execution

1. Detect migration framework (Laravel, Knex, Prisma, TypeORM, Alembic)
2. Parse `up()` and `down()` blocks
3. Verify rollback symmetry between both blocks
4. Warn about destructive operations (DROP TABLE, DROP COLUMN)
5. Report missing column defaults for NOT NULL columns

## Examples

```bash
# Verify single migration
$bdev:migration-rollback ./migrations/2024_01_01_create_users.php

# Verify directory
$bdev:migration-rollback ./database/migrations

# Strict mode
$bdev:migration-rollback ./migrations --strict
```