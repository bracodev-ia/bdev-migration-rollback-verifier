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
$bdev:migration-rollback <path> [--strict] [--json] [--verbose]
```

## Arguments

- `path` — Migration file or directory to verify (required)

## Options

- `--strict`, `-s` — Treat warnings as errors
- `--json`, `-j` — Print results as JSON
- `--verbose`, `-v` — Print error codes and stack traces
- `--help`, `-h` — Show the help text
- `--version`, `-V` — Show the version

## Exit Codes

- `0` — every migration is valid
- `1` — errors found (or warnings when `--strict` is enabled)
- `5` — invalid input or usage error

## Execution

1. Detect migration framework (Laravel, Knex, Prisma, TypeORM, Alembic, Sequelize, Flyway, Django)
2. Parse `up()` and `down()` blocks
3. Verify rollback symmetry between both blocks
4. Warn about destructive operations (DROP TABLE, DROP COLUMN)
5. Report missing column defaults for NOT NULL columns
6. Resolve the external rollback script for Prisma (`down.sql`, `rollback.sql`) and Flyway (`U<version>__*.sql`) when present, otherwise report `NO_NATIVE_ROLLBACK`

## Examples

```bash
# Verify single migration
$bdev:migration-rollback ./migrations/2024_01_01_create_users.php

# Verify directory
$bdev:migration-rollback ./database/migrations

# Strict mode
$bdev:migration-rollback ./migrations --strict

# JSON output for CI
$bdev:migration-rollback ./migrations --json
```
