import type { MigrationOperation } from '../models/migration.js';

export type MigrationFramework = 'laravel' | 'knex' | 'prisma' | 'typeorm' | 'alembic' | 'sequelize' | 'flyway' | 'django';

export interface ParsedMigration {
    framework: MigrationFramework;
    upOperations: unknown[];
    downOperations: unknown[];
    /** False when the framework itself has no rollback mechanism (e.g. Prisma, Flyway Community). */
    supportsNativeRollback?: boolean;
    metadata: {
        version?: string;
        timestamp?: string;
        description?: string;
    };
}

export interface FrameworkParser {
    framework: MigrationFramework;
    canParse: (content: string, filePath?: string) => boolean;
    parse: (content: string, filePath: string) => ParsedMigration;
    /** Locates an external rollback script for frameworks without a native down migration. */
    resolveRollbackPath?: (filePath: string) => string | null;
}