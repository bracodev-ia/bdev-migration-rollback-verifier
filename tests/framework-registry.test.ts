import { describe, it, expect } from 'vitest';
import { createVerifier } from '../src/index';
import { DEFAULT_GUARDRAIL_CONFIG } from '../src/config/guardrails';

describe('Framework registry', () => {
    it('should register every supported parser', () => {
        const verifier = createVerifier();

        expect(verifier.getSupportedFrameworks()).toEqual(
            expect.arrayContaining([
                'laravel',
                'knex',
                'prisma',
                'typeorm',
                'alembic',
                'sequelize',
                'flyway',
                'django'
            ])
        );
    });

    it('should allow every registered framework by default', () => {
        const verifier = createVerifier();
        const registered = verifier.getSupportedFrameworks();

        for (const framework of registered) {
            expect(DEFAULT_GUARDRAIL_CONFIG.allowedFrameworks).toContain(framework);
        }
    });
});
