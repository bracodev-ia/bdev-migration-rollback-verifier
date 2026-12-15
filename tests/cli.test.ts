import { describe, it, expect, vi, afterEach } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseCliArgs, runCli } from '../src/cli';

const FIXTURES = join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures');
const VALID_MIGRATION = join(FIXTURES, 'laravel', '2024_01_01_000000_create_users_table.php');
const INVALID_MIGRATION = join(FIXTURES, 'laravel', '2024_01_02_000000_add_email_to_users_table.php');

afterEach(() => {
    vi.restoreAllMocks();
});

describe('CLI argument parsing', () => {
    it('should read the path and the flags', () => {
        const options = parseCliArgs(['./migrations', '--strict', '--json', '--verbose']);

        expect(options.path).toBe('./migrations');
        expect(options.strict).toBe(true);
        expect(options.json).toBe(true);
        expect(options.verbose).toBe(true);
    });

    it('should reject unknown options', () => {
        expect(() => parseCliArgs(['./migrations', '--nope'])).toThrow(/Unknown option/);
    });

    it('should reject more than one path', () => {
        expect(() => parseCliArgs(['./a', './b'])).toThrow(/Only one path/);
    });
});

describe('CLI execution', () => {
    it('should print the help and exit with 0', async () => {
        const logs: string[] = [];
        vi.spyOn(console, 'log').mockImplementation(message => logs.push(String(message)));

        const exitCode = await runCli(['--help']);

        expect(exitCode).toBe(0);
        expect(logs.join('\n')).toContain('Usage:');
    });

    it('should print the version and exit with 0', async () => {
        const logs: string[] = [];
        vi.spyOn(console, 'log').mockImplementation(message => logs.push(String(message)));

        const exitCode = await runCli(['--version']);

        expect(exitCode).toBe(0);
        expect(logs.join('\n')).toMatch(/\d+\.\d+\.\d+/);
    });

    it('should exit with 0 for a valid migration', async () => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined);

        const exitCode = await runCli([VALID_MIGRATION]);

        expect(exitCode).toBe(0);
    });

    it('should exit with 1 when a migration has errors', async () => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined);

        const exitCode = await runCli([INVALID_MIGRATION]);

        expect(exitCode).toBe(1);
    });

    it('should print valid JSON with the --json flag', async () => {
        const logs: string[] = [];
        vi.spyOn(console, 'log').mockImplementation(message => logs.push(String(message)));

        await runCli([INVALID_MIGRATION, '--json']);

        const parsed = JSON.parse(logs.join('\n'));
        expect(parsed).toHaveLength(1);
        expect(parsed[0].issues[0].code).toBe('MISSING_ROLLBACK');
    });

    it('should exit with 5 when no path is given', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const exitCode = await runCli([]);

        expect(exitCode).toBe(5);
    });
});
