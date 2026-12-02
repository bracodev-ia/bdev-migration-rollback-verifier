# bdev-migration-rollback-verifier

An AI agent skill that checks database migrations for valid rollback paths and destructive schema operations.

## Features
- Verifies symmetry between `up()` and `down()` migration blocks.
- Warns about destructive drops and missing column defaults.
- Supports Laravel, Knex, Prisma, TypeORM, and Alembic migrations.

## Repository Structure
- `SKILL.md`: Core skill instructions.
- `README.md`: English documentation.
- `README.es.md`: Bilingual documentation.

## Installation
```bash
mkdir -p .opencode/skills/bdev-migration-rollback-verifier
cp SKILL.md .opencode/skills/bdev-migration-rollback-verifier/SKILL.md
```

## Usage

Run before merging database schema changes into staging or production branches.

## License

MIT License