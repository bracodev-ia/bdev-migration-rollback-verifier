import { describe, it, expect } from 'vitest';
import {
    GuardrailConfig,
    DEFAULT_GUARDRAIL_CONFIG,
    mergeConfig,
    validateConfig,
    parseFlags
} from '../src/config/guardrails';

describe('Guardrail Configuration', () => {
    describe('DEFAULT_GUARDRAIL_CONFIG', () => {
        it('should have valid default values', () => {
            expect(DEFAULT_GUARDRAIL_CONFIG.maxFileSize).toBeGreaterThan(0);
            expect(DEFAULT_GUARDRAIL_CONFIG.maxFilesPerDirectory).toBeGreaterThan(0);
            expect(DEFAULT_GUARDRAIL_CONFIG.allowedExtensions.length).toBeGreaterThan(0);
            expect(DEFAULT_GUARDRAIL_CONFIG.allowedFrameworks.length).toBeGreaterThan(0);
            expect(DEFAULT_GUARDRAIL_CONFIG.maxIssues).toBeGreaterThan(0);
            expect(DEFAULT_GUARDRAIL_CONFIG.cacheTtlMs).toBeGreaterThanOrEqual(0);
        });
    });

    describe('mergeConfig', () => {
        it('should merge configs correctly', () => {
            const overrides = { maxFileSize: 5000000, failOnWarning: true };
            const result = mergeConfig(DEFAULT_GUARDRAIL_CONFIG, overrides);
            
            expect(result.maxFileSize).toBe(5000000);
            expect(result.failOnWarning).toBe(true);
            expect(result.maxFilesPerDirectory).toBe(DEFAULT_GUARDRAIL_CONFIG.maxFilesPerDirectory);
        });

        it('should preserve defaults when no overrides', () => {
            const result = mergeConfig(DEFAULT_GUARDRAIL_CONFIG, {});
            expect(result).toEqual(DEFAULT_GUARDRAIL_CONFIG);
        });
    });

    describe('validateConfig', () => {
        it('should return empty array for valid config', () => {
            const errors = validateConfig(DEFAULT_GUARDRAIL_CONFIG);
            expect(errors).toHaveLength(0);
        });

        it('should detect invalid maxFileSize', () => {
            const config = { ...DEFAULT_GUARDRAIL_CONFIG, maxFileSize: 0 };
            const errors = validateConfig(config);
            
            expect(errors).toContain('maxFileSize must be greater than 0');
        });

        it('should detect invalid maxFilesPerDirectory', () => {
            const config = { ...DEFAULT_GUARDRAIL_CONFIG, maxFilesPerDirectory: -1 };
            const errors = validateConfig(config);
            
            expect(errors).toContain('maxFilesPerDirectory must be greater than 0');
        });

        it('should detect empty allowedExtensions', () => {
            const config = { ...DEFAULT_GUARDRAIL_CONFIG, allowedExtensions: [] };
            const errors = validateConfig(config);
            
            expect(errors).toContain('allowedExtensions cannot be empty');
        });

        it('should detect invalid maxIssues', () => {
            const config = { ...DEFAULT_GUARDRAIL_CONFIG, maxIssues: 0 };
            const errors = validateConfig(config);
            
            expect(errors).toContain('maxIssues must be greater than 0');
        });

        it('should detect negative cacheTtlMs', () => {
            const config = { ...DEFAULT_GUARDRAIL_CONFIG, cacheTtlMs: -100 };
            const errors = validateConfig(config);
            
            expect(errors).toContain('cacheTtlMs cannot be negative');
        });
    });

    describe('parseFlags', () => {
        it('should parse --strict flag', () => {
            const flags = parseFlags(['--strict']);
            expect(flags.strict).toBe(true);
        });

        it('should parse -s flag', () => {
            const flags = parseFlags(['-s']);
            expect(flags.strict).toBe(true);
        });

        it('should parse --fail-fast flag', () => {
            const flags = parseFlags(['--fail-fast']);
            expect(flags.failFast).toBe(true);
        });

        it('should parse --verbose flag', () => {
            const flags = parseFlags(['--verbose', '-v']);
            expect(flags.verbose).toBe(true);
        });

        it('should parse --json flag', () => {
            const flags = parseFlags(['--json']);
            expect(flags.json).toBe(true);
        });

        it('should parse --cache flag', () => {
            const flags = parseFlags(['--cache']);
            expect(flags.cache).toBe(true);
        });

        it('should return empty object for empty array', () => {
            const flags = parseFlags([]);
            expect(flags).toEqual({});
        });
    });
});