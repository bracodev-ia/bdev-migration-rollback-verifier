import type { MigrationOperation } from '../models/migration.js';

const IDENTIFIER = '`[^`]+`|"[^"]+"|\\[[^\\]]+\\]|[A-Za-z_][A-Za-z0-9_$]*';

const RESERVED_AFTER_ADD = new Set([
    'CONSTRAINT',
    'PRIMARY',
    'UNIQUE',
    'FOREIGN',
    'CHECK',
    'INDEX',
    'KEY',
    'EXCLUDE'
]);

export function unquoteIdentifier(value: string): string {
    const trimmed = value.trim();

    if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith('`') && trimmed.endsWith('`')) ||
        (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
        return trimmed.slice(1, -1);
    }

    return trimmed;
}

interface LocatedOperation {
    offset: number;
    operation: MigrationOperation;
}

/**
 * Extracts schema operations from a raw SQL script.
 * Statements are located by keyword and returned in source order.
 */
export function extractSqlOperations(sql: string): MigrationOperation[] {
    const located: LocatedOperation[] = [];
    let text = sql;

    const scan = (
        pattern: RegExp,
        build: (match: RegExpMatchArray) => MigrationOperation | null
    ): void => {
        text = text.replace(pattern, (full: string, ...args: unknown[]) => {
            const offset = args[args.length - 2] as number;
            const match = [full, ...args.slice(0, args.length - 2)] as unknown as RegExpMatchArray;
            const operation = build(match);

            if (operation) {
                located.push({ offset, operation });
            }

            return ' '.repeat(full.length);
        });
    };

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+ADD\\s+CONSTRAINT\\s+(${IDENTIFIER})\\s+FOREIGN\\s+KEY`,
            'gi'
        ),
        (match) => ({
            type: 'add_foreign_key',
            tableName: unquoteIdentifier(match[1]),
            constraintName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+RENAME\\s+COLUMN\\s+(${IDENTIFIER})\\s+TO\\s+(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'rename_column',
            tableName: unquoteIdentifier(match[1]),
            columnName: unquoteIdentifier(match[2]),
            newColumnName: unquoteIdentifier(match[3])
        })
    );

    scan(
        new RegExp(`ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+RENAME\\s+TO\\s+(${IDENTIFIER})`, 'gi'),
        (match) => ({
            type: 'rename_table',
            tableName: unquoteIdentifier(match[1]),
            newTableName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+DROP\\s+COLUMN\\s+(?:IF\\s+EXISTS\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'drop_column',
            tableName: unquoteIdentifier(match[1]),
            columnName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+DROP\\s+CONSTRAINT\\s+(?:IF\\s+EXISTS\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'drop_constraint',
            tableName: unquoteIdentifier(match[1]),
            constraintName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+ALTER\\s+COLUMN\\s+(${IDENTIFIER})\\s+(?:TYPE|SET\\s+DATA\\s+TYPE)`,
            'gi'
        ),
        (match) => ({
            type: 'modify_column',
            tableName: unquoteIdentifier(match[1]),
            columnName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `ALTER\\s+TABLE\\s+(${IDENTIFIER})\\s+ADD\\s+(?:COLUMN\\s+)?(?:IF\\s+NOT\\s+EXISTS\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => {
            const columnName = unquoteIdentifier(match[2]);

            if (RESERVED_AFTER_ADD.has(columnName.toUpperCase())) {
                return null;
            }

            return {
                type: 'add_column',
                tableName: unquoteIdentifier(match[1]),
                columnName
            };
        }
    );

    scan(
        new RegExp(
            `CREATE\\s+(?:UNIQUE\\s+)?INDEX\\s+(?:CONCURRENTLY\\s+)?(?:IF\\s+NOT\\s+EXISTS\\s+)?(${IDENTIFIER})\\s+ON\\s+(?:ONLY\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'add_index',
            indexName: unquoteIdentifier(match[1]),
            tableName: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `DROP\\s+INDEX\\s+(?:CONCURRENTLY\\s+)?(?:IF\\s+EXISTS\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'drop_index',
            indexName: unquoteIdentifier(match[1])
        })
    );

    scan(
        new RegExp(
            `CONSTRAINT\\s+(${IDENTIFIER})\\s+FOREIGN\\s+KEY\\s*\\([^)]*\\)\\s*REFERENCES\\s+(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'add_foreign_key',
            constraintName: unquoteIdentifier(match[1]),
            referencedTable: unquoteIdentifier(match[2])
        })
    );

    scan(
        new RegExp(
            `CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(${IDENTIFIER})`,
            'gi'
        ),
        (match) => ({
            type: 'create_table',
            tableName: unquoteIdentifier(match[1])
        })
    );

    scan(
        new RegExp(`DROP\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?(${IDENTIFIER})`, 'gi'),
        (match) => ({
            type: 'drop_table',
            tableName: unquoteIdentifier(match[1])
        })
    );

    const sorted = located.sort((a, b) => a.offset - b.offset);
    const operations = sorted.map(entry => entry.operation);

    return attachInlineForeignKeyTables(operations);
}

/**
 * Inline foreign keys declared inside CREATE TABLE have no table of their own;
 * they belong to the closest preceding create_table operation.
 */
function attachInlineForeignKeyTables(operations: MigrationOperation[]): MigrationOperation[] {
    let currentTable: string | undefined;

    for (const operation of operations) {
        if (operation.type === 'create_table') {
            currentTable = operation.tableName;
            continue;
        }

        if (operation.type === 'add_foreign_key' && !operation.tableName && currentTable) {
            operation.tableName = currentTable;
        }
    }

    return operations;
}
