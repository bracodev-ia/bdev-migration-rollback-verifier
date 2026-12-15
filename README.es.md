<p align="center">
  <img src="./splash.webp" alt="Migration Rollback Verifier"/>
</p>

<p>
  <a href="#características">Características</a> •
  <a href="#instalación">Instalar</a> •
  <a href="#uso">Uso</a> •
  <a href="#frameworks-soportados">Soportados</a> •
  <a href="#reglas-de-verificación">Reglas</a> •
  <a href="#contribuir">Contribuir</a> •
  <a href="#licencia">Licencia</a>
</p>

<div>

[![Licencia: Apache 2.0](https://img.shields.io/badge/Licencia-Apache%202.0-06B6D4.svg)](./LICENSE)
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

*Skill para agentes de IA que verifica que las migraciones de base de datos tengan un rollback seguro y evita operaciones destructivas.*

🌐 [English](README.md) | **Español**

Validado con [agent-skills-lint](https://github.com/swarmclawai/agent-skills-lint)

</div>

## Características

- Verifica la simetría entre los métodos `up()` y `down()`
- Advierte sobre eliminaciones destructivas y columnas sin valor por defecto
- Compatible con migraciones de Laravel, Knex, Prisma, TypeORM, Alembic, Sequelize, Flyway y Django
- Detecta el framework de migración automáticamente a partir del contenido del archivo
- Resuelve scripts de rollback externos para Prisma y Flyway
- Proporciona sugerencias para alternativas más seguras
- Arquitectura modular y extensible

## Estructura del Repositorio

```text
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
pnpm install
```

## Uso

### CLI

```bash
pnpm dlx bdev-migration-rollback-verifier <ruta> [--strict] [--json] [--verbose]
```

| Opción            | Descripción                              |
| ----------------- | ---------------------------------------- |
| `--strict`, `-s`  | Tratar las advertencias como errores     |
| `--json`, `-j`    | Imprimir los resultados en JSON          |
| `--verbose`, `-v` | Imprimir códigos de error y stack traces |
| `--help`, `-h`    | Mostrar la ayuda                         |
| `--version`, `-V` | Mostrar la versión                       |

Códigos de salida: `0` válido, `1` se encontraron errores (o advertencias con `--strict`), `5` entrada inválida.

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
- **Sequelize** (.js, .ts)
- **Flyway** (.sql)
- **Django** (.py)

## Reglas de Verificación

### Errores

- Falta operación de rollback en `down()` para operaciones en `up()`

### Advertencias

- Operaciones destructivas: DROP TABLE, DROP COLUMN
- Columnas sin valores por defecto que son NOT NULL
- `NO_NATIVE_ROLLBACK`: el framework no tiene mecanismo de rollback y no se encontró un script de rollback (Prisma espera `down.sql` o `rollback.sql`, Flyway espera `U<version>__*.sql`)

### Info

- Framework de migración detectado
- Conteo total de operaciones

## Roadmap

Ver [ROADMAP.md](./ROADMAP.md) para características y mejoras planeadas.

## Evaluación

Ver [evals/evals.json](./evals/evals.json) para escenarios de evaluación.

## Guardrails y Verificación

### Límites Duros

- **Nunca modificar o eliminar archivos de migraciones** — la herramienta solo lee y reporta
- **Nunca intentar conexiones a la base de datos** — solo análisis estático
- **Nunca leer archivos `.env` o secretos** — solo parsear el código fuente de la migración
- **Nunca asumir que la migración se ejecutará en producción** — verificar primero localmente
- **Nunca ignorar las advertencias** — tratarlas como posibles bloqueadores de deployment

### Condiciones de Éxito/Fallo

- **Éxito**: Código de salida `0` Y `isValid: true` para todos los archivos, sin errores
- **Fallo**: Código de salida `1` si se encuentra algún error, o advertencias con flag `--strict`

### Ejemplos

```bash
# Verificar una migración
pnpm dlx bdev-migration-rollback-verifier ./migrations/2024_01_01_create_users.php

# Verificar todo un directorio
pnpm dlx bdev-migration-rollback-verifier ./database/migrations

# Modo estricto (fallar en advertencias)
pnpm dlx bdev-migration-rollback-verifier ./migrations --strict
```

## Contribuir

Ver [CONTRIBUTING.md](./CONTRIBUTING.md).

## Licencia

Licenciado bajo [Apache License 2.0](./LICENSE). Ver [NOTICE](./NOTICE) para detalles de atribución.

## Autor

**Brayan Rincón** (`bracodev` / `BDEV`) — [braco.dev](https://braco.dev) · `dev@braco.dev`