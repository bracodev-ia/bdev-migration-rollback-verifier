# Migration Rollback Verifier

*Skill para agentes de IA que verifica que las migraciones de base de datos tengan un rollback seguro y evita operaciones destructivas.*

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

Validado con [agent-skills-lint](https://github.com/swarmclawai/agent-skills-lint)

## Características

- Verifica la simetría entre los métodos `up()` y `down()`
- Advierte sobre eliminaciones destructivas y columnas sin valor por defecto
- Compatible con migraciones de Laravel, Knex, Prisma, TypeORM y Alembic
- Detecta el framework de migración automáticamente
- Proporciona sugerencias para alternativas más seguras
- Arquitectura modular y extensible

## Estructura del Repositorio

```
src/
├── index.ts                      # Punto de entrada principal
├── models/
│   ├── migration.ts             # Modelos de dominio y tipos
│   └── parser.ts                # Interfaces de parser
├── parsers/
│   └── migration-parsers.ts     # Parsers específicos por framework
└── analyzer/
    └── migration-analyzer.ts    # Lógica de verificación de rollback
```

## Instalación

```bash
npm install
```

## Uso

### CLI

```bash
npx ts-node src/index.ts <ruta-a-migracion>
```

### API

```typescript
import { createVerifier, verifyMigrations } from './src/index';

const verifier = createVerifier();
const result = verifier.verifyFile('./migrations/2024_01_01_create_users.php');

console.log(result.isValid);
console.log(result.issues);
```

### Verificar Directorio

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

## Frameworks Soportados

- **Laravel** (.php)
- **Knex** (.js, .ts)
- **Prisma** (.sql)
- **TypeORM** (.ts)
- **Alembic** (.py)

## Reglas de Verificación

### Errores

- Falta operación de rollback en `down()` para operaciones en `up()`

### Advertencias

- Operaciones destructivas: DROP TABLE, DROP COLUMN
- Columnas sin valores por defecto que son NOT NULL

### Info

- Framework de migración detectado
- Conteo total de operaciones

## Roadmap

Ver [ROADMAP.md](./ROADMAP.md) para características y mejoras planeadas.

## Licencia

[Licencia MIT](./LICENSE)

## English Overview

An AI agent skill that checks database migrations for valid rollback paths and destructive schema operations.