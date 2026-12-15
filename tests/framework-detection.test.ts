import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { createVerifier, FrameworkDetectionError } from '../src/index';

const FIXTURES = join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures');

describe('Framework detection', () => {
    it('should detect typeorm migrations in .ts files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'typeorm', '1700000000000-CreateUsers.ts')
        );

        expect(result.file.framework).toBe('typeorm');
    });

    it('should detect knex migrations in .ts files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'knex', '20240101000000_create_users.ts')
        );

        expect(result.file.framework).toBe('knex');
    });

    it('should detect sequelize migrations in .js files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'sequelize', '20240101000000-create-users.js')
        );

        expect(result.file.framework).toBe('sequelize');
    });

    it('should detect flyway migrations in .sql files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(join(FIXTURES, 'flyway', 'V1__create_users.sql'));

        expect(result.file.framework).toBe('flyway');
    });

    it('should detect django migrations in .py files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(join(FIXTURES, 'django', '0001_initial.py'));

        expect(result.file.framework).toBe('django');
    });

    it('should detect laravel migrations in .php files', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(
            join(FIXTURES, 'laravel', '2024_01_01_000000_create_users_table.php')
        );

        expect(result.file.framework).toBe('laravel');
    });

    it('should reject frameworks outside the allowed list', () => {
        const verifier = createVerifier({ allowedFrameworks: ['laravel'] });

        expect(() =>
            verifier.verifyFile(join(FIXTURES, 'django', '0001_initial.py'))
        ).toThrow(FrameworkDetectionError);
    });
});
