# Migration Rollback Verifier

*An AI agent skill that checks database migrations for valid rollback paths and destructive schema operations.*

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

Validated with [agent-skills-lint](https://github.com/swarmclawai/agent-skills-lint)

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

## License

[MIT License](./LICENSE)