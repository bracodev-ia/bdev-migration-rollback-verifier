import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { createVerifier } from '../src/index';

const FIXTURES = join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures');
const MIGRATION_WITH_RETURN_TYPE = join(
    FIXTURES,
    'laravel',
    '2024_01_02_000000_add_email_to_users_table.php'
);

describe('Laravel parser', () => {
    it('should parse migrations that declare a return type', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(MIGRATION_WITH_RETURN_TYPE);

        expect(result.file.operations).toEqual([
            expect.objectContaining({ type: 'add_column', tableName: 'users', columnName: 'email' })
        ]);
    });

    it('should report a missing rollback when down() is absent', () => {
        const verifier = createVerifier();

        const result = verifier.verifyFile(MIGRATION_WITH_RETURN_TYPE);

        expect(result.issues.map(issue => issue.code)).toContain('MISSING_ROLLBACK');
        expect(result.isValid).toBe(false);
    });
});
