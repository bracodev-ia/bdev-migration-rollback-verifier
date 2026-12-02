# bdev-migration-rollback-verifier

Skill para agentes de IA que verifica que las migraciones de base de datos tengan un rollback seguro y evita operaciones destructivas.

## Características
- Verifica la simetría entre los métodos `up()` y `down()`.
- Advierte sobre eliminaciones destructivas y columnas sin valor por defecto.
- Compatible con migraciones de Laravel, Knex, Prisma, TypeORM y Alembic.

## Estructura del Repositorio
- `SKILL.md`: Instrucciones principales de la skill.
- `README.md`: Documentación en inglés.
- `README.es.md`: Documentación en español e inglés.

## Instalación
```bash
mkdir -p .opencode/skills/bdev-migration-rollback-verifier
cp SKILL.md .opencode/skills/bdev-migration-rollback-verifier/SKILL.md
```

## Uso

Ejecútala antes de fusionar cambios de esquema de base de datos en ramas principales.

## Licencia

Licencia MIT

## English Overview

An AI agent skill that checks database migrations for valid rollback paths and destructive schema operations. Licensed under MIT.