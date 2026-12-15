import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { createVerifier } from '../src/index';
import { PrismaParser, FlywayParser } from '../src/parsers/migration-parsers';

const FIXTURES = join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures');

describe('Prisma parser', () => {
    it('should extract real operations from the migration SQL', () => {
        const parser = new PrismaParser();
        const filePath = join(FIXTURES, 'prisma', '20240101000000_create_users', 'migration.sql');

        const parsed = parser.parse(
            'CREATE TABLE "users" ("id" SERIAL NOT NULL);\nCREATE INDEX "IDX_users_email" ON "users"("email");',
            filePath
        );

        expect(parsed.upOperations).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ type: 'create_table', tableName: 'users' }),
                expect.objectContaining({ type: 'add_index', indexName: 'IDX_users_email', tableName: 'users' })
            ])
        );
    });

    it('should declare that prisma has no native rollback', () => {
        const parser = new PrismaParser();

        const parsed = parser.parse('SELECT 1;', join(FIXTURES, 'prisma', 'x', 'migration.sql'));

        expect(parsed.supportsNativeRollback).toBe(false);
    });

    it('should resolve a sibling down.sql as rollback script', () => {
        const parser = new PrismaParser();
        const filePath = join(FIXTURES, 'prisma', '20240101000000_create_users', 'migration.sql');

        expect(parser.resolveRollbackPath?.(filePath)).toBe(
            join(FIXTURES, 'prisma', '20240101000000_create_users', 'down.sql')
        );
    });
});

describe('Flyway parser', () => {
    it('should extract real operations from the versioned script', () => {
        const parser = new FlywayParser();
        const filePath = join(FIXTURES, 'flyway', 'V2__add_email.sql');

        const parsed = parser.parse(
            'ALTER TABLE users ADD COLUMN email VARCHAR(255) NOT NULL;\nCREATE INDEX idx_users_email ON users (email);',
            filePath
        );

        expect(parsed.upOperations).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ type: 'add_column', tableName: 'users', columnName: 'email' }),
                expect.objectContaining({ type: 'add_index', indexName: 'idx_users_email', tableName: 'users' })
            ])
        );
    });

    it('should resolve a sibling U-script as rollback script', () => {
        const parser = new FlywayParser();
        const filePath = join(FIXTURES, 'flyway', 'V2__add_email.sql');

        expect(parser.resolveRollbackPath?.(filePath)).toBe(
            join(FIXTURES, 'flyway', 'U2__add_email.sql')
        );
    });
});

describe('Rollback resolution', () => {
    it('should use the prisma down.sql as rollback operations', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'prisma', '20240101000000_create_users', 'migration.sql')
        );

        expect(result.file.rollbackOperations).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ type: 'drop_table', tableName: 'users' }),
                expect.objectContaining({ type: 'drop_index', indexName: 'IDX_users_email' })
            ])
        );
        expect(result.issues.map(issue => issue.code)).not.toContain('NO_NATIVE_ROLLBACK');
    });

    it('should use the flyway undo script as rollback operations', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(join(FIXTURES, 'flyway', 'V2__add_email.sql'));

        expect(result.file.rollbackOperations).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ type: 'drop_column', tableName: 'users', columnName: 'email' }),
                expect.objectContaining({ type: 'drop_index', indexName: 'idx_users_email' })
            ])
        );
        expect(result.issues.map(issue => issue.code)).not.toContain('NO_NATIVE_ROLLBACK');
    });

    it('should report a single warning when no rollback script exists', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'prisma', '20240101000001_add_nickname', 'migration.sql')
        );

        const codes = result.issues.map(issue => issue.code);
        expect(codes).toContain('NO_NATIVE_ROLLBACK');
        expect(codes.filter(code => code === 'NO_NATIVE_ROLLBACK')).toHaveLength(1);
        expect(codes).not.toContain('MISSING_ROLLBACK');
    });
});
