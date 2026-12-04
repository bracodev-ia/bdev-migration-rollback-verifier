import type { MigrationOperation } from '../models/migration';

export type MigrationFramework = 'laravel' | 'knex' | 'prisma' | 'typeorm' | 'alembic' | 'sequelize' | 'flyway' | 'django';

export interface ParsedMigration {
    framework: MigrationFramework;
    upOperations: unknown[];
    downOperations: unknown[];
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
}