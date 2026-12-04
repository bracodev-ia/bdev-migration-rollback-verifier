# Migration Rollback Verifier

<p align="center">
  <img src="./splash.webp" alt="Migration Rollback Verifier" width="400" />
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#installation">Install</a> •
  <a href="#usage">Usage</a> •
  <a href="#supported-frameworks">Supported</a> •
  <a href="#verification-rules">Rules</a> •
  <a href="#guardrails--verification">Guardrails</a> •
  <a href="#contributing">Contribute</a>
</p>

<div align="center">

[![opencode](https://img.shields.io/badge/opencode-validated-green)](./BADGES.md)
[![codex](https://img.shields.io/badge/codex-validated-green)](./BADGES.md)
[![claude](https://img.shields.io/badge/claude-validated-green)](./BADGES.md)
[![copilot](https://img.shields.io/badge/copilot-validated-green)](./BADGES.md)
[![gemini](https://img.shields.io/badge/gemini-validated-green)](./BADGES.md)
[![cursor](https://img.shields.io/badge/cursor-validated-green)](./BADGES.md)
[![claw](https://img.shields.io/badge/claw-validated-green)](./BADGES.md)
[![hermes](https://img.shields.io/badge/hermes-validated-green)](./BADGES.md)
[![generic](https://img.shields.io/badge/generic-validated-green)](./BADGES.md)
[![aider](https://img.shields.io/badge/aider-validated-green)](./BADGES.md)

*An AI agent skill that checks database migrations for valid rollback paths and destructive schema operations.*

🌐 **English** | [Español](README.es.md)

</div>

## Features

- Verifies symmetry between `up()` and `down()` migration blocks
- Warns about destructive drops and missing column defaults
- Supports Laravel, Knex, Prisma, TypeORM, and Alembic migrations
- Detects migration framework automatically
- Provides suggestions for safer alternatives
- Modular and extensible architecture

## Repository Structure

```
src/
├── index.ts                      # Main entry point
├── models/
│   ├── migration.ts             # Domain models and types
│   └── parser.ts                # Parser interfaces
├── parsers/
│   └── migration-parsers.ts     # Framework-specific parsers
└── analyzer/
    └── migration-analyzer.ts    # Rollback verification logic
```

## Installation

```bash
npm install
```

## Usage

### CLI

```bash
npx ts-node src/index.ts <path-to-migration>
```

### API

```typescript
import { createVerifier, verifyMigrations } from './src/index';

const verifier = createVerifier();
const result = verifier.verifyFile('./migrations/2024_01_01_create_users.php');

console.log(result.isValid);
console.log(result.issues);
```

### Verify Directory

```typescript
import { verifyMigrations } from './src/index';

const results = verifyMigrations('./database/migrations');

results.forEach(result => {
    console.log(`${result.file.fileName}: ${result.isValid ? 'OK' : 'FAILED'}`);
    result.issues.forEach(issue => {
        console.log(`  [${issue.severity}] ${issue.code}: ${issue.message}`);
    });
});
```

## Supported Frameworks

- **Laravel** (.php)
- **Knex** (.js, .ts)
- **Prisma** (.sql)
- **TypeORM** (.ts)
- **Alembic** (.py)

## Verification Rules

### Errors

- Missing rollback operation in `down()` for `up()` operations

### Warnings

- Destructive operations: DROP TABLE, DROP COLUMN
- Columns without defaults that are NOT NULL

### Info

- Migration framework detected
- Total operations count

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for planned features and improvements.

## Evaluation

See [evals/evals.json](./evals/evals.json) for benchmark scenarios.

## Guardrails & Verification

### Hard Boundaries

- **Never modify or delete migration files** — tool only reads and reports
- **Never attempt database connections** — static analysis only
- **Never read `.env` or secret files** — parse migration source code only
- **Never assume migration will run in production** — verify locally first
- **Never ignore warnings** — treat as potential deploy blockers

### Pass/Fail Conditions

- **Pass**: Exit code `0` AND `isValid: true` for all files, no errors
- **Fail**: Exit code `1` if any error found, or warnings with `--strict` flag

### Examples

```bash
# Verify single migration
npx bdev-migration-rollback-verifier ./migrations/2024_01_01_create_users.php

# Verify entire directory
npx bdev-migration-rollback-verifier ./database/migrations

# Strict mode (fail on warnings)
npx bdev-migration-rollback-verifier ./migrations --strict
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT License](./LICENSE)