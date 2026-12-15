#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { createVerifier } from './index.js';
import { getExitCode, InvalidInputError, isVerificationError } from './utils/errors.js';
import type { VerificationResult } from './models/migration.js';

export interface CliOptions {
    path: string;
    strict: boolean;
    json: boolean;
    verbose: boolean;
    help: boolean;
    version: boolean;
}

const HELP_TEXT = `Usage: bdev-migration-rollback-verifier <path> [options]

Verify database migrations for safe rollback paths and destructive operations.

Arguments:
  path                 Migration file or directory to verify (required)

Options:
  -s, --strict         Treat warnings as errors
  -j, --json           Print results as JSON
  -v, --verbose        Print error codes and stack traces
  -h, --help           Show this help
  -V, --version        Show the version

Exit codes:
  0  every migration is valid
  1  errors found (or warnings when --strict is enabled)
  5  invalid input or usage error`;

export function parseCliArgs(argv: string[]): CliOptions {
    const options: CliOptions = {
        path: '',
        strict: false,
        json: false,
        verbose: false,
        help: false,
        version: false
    };

    const positional: string[] = [];

    for (const arg of argv) {
        switch (arg) {
            case '--strict':
            case '-s':
                options.strict = true;
                break;
            case '--json':
            case '-j':
                options.json = true;
                break;
            case '--verbose':
            case '-v':
                options.verbose = true;
                break;
            case '--help':
            case '-h':
                options.help = true;
                break;
            case '--version':
            case '-V':
                options.version = true;
                break;
            default:
                if (arg.startsWith('-')) {
                    throw new InvalidInputError(`Unknown option: ${arg}`, arg);
                }
                positional.push(arg);
        }
    }

    if (positional.length > 1) {
        throw new InvalidInputError(
            `Only one path can be verified at a time (received ${positional.length})`,
            positional.join(' ')
        );
    }

    options.path = positional[0] ?? '';

    return options;
}

export function formatResults(results: VerificationResult[]): string {
    const lines: string[] = [];

    for (const result of results) {
        lines.push(
            `${result.isValid ? 'PASS' : 'FAIL'} ${result.file.fileName} (${result.file.framework})`
        );

        for (const issue of result.issues) {
            lines.push(`  [${issue.severity}] ${issue.code}: ${issue.message}`);

            if (issue.suggestedFix) {
                lines.push(`      fix: ${issue.suggestedFix}`);
            }
        }
    }

    const totals = results.reduce(
        (accumulator, result) => ({
            errors: accumulator.errors + result.summary.errors,
            warnings: accumulator.warnings + result.summary.warnings
        }),
        { errors: 0, warnings: 0 }
    );

    lines.push('');
    lines.push(`Files: ${results.length} | errors: ${totals.errors} | warnings: ${totals.warnings}`);

    return lines.join('\n');
}

function readPackageVersion(): string {
    try {
        const packageJson = JSON.parse(
            readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
        ) as { version?: string };

        return packageJson.version ?? '0.0.0';
    } catch {
        return '0.0.0';
    }
}

export async function runCli(argv: string[]): Promise<number> {
    let options: CliOptions;

    try {
        options = parseCliArgs(argv);
    } catch (error) {
        console.error(`Error: ${(error as Error).message}`);
        return getExitCode(error);
    }

    if (options.help) {
        console.log(HELP_TEXT);
        return 0;
    }

    if (options.version) {
        console.log(readPackageVersion());
        return 0;
    }

    if (!options.path) {
        console.error('Error: a migration path is required\n');
        console.error(HELP_TEXT);
        return getExitCode(new InvalidInputError('A migration path is required', ''));
    }

    if (!existsSync(options.path)) {
        console.error(`Error: path not found: ${options.path}`);
        return getExitCode(new InvalidInputError(`Path not found: ${options.path}`, options.path));
    }

    try {
        const verifier = createVerifier();
        const results = statSync(options.path).isDirectory()
            ? verifier.verifyDirectory(options.path)
            : [verifier.verifyFile(options.path)];

        if (options.json) {
            console.log(JSON.stringify(results, null, 2));
        } else {
            console.log(formatResults(results));
        }

        const hasErrors = results.some(result => result.summary.errors > 0);
        const hasWarnings = results.some(result => result.summary.warnings > 0);

        return hasErrors || (options.strict && hasWarnings) ? 1 : 0;
    } catch (error) {
        const exitCode = getExitCode(error);

        if (options.json) {
            console.error(
                JSON.stringify(
                    {
                        error: isVerificationError(error) ? error.toJSON() : (error as Error).message,
                        exitCode
                    },
                    null,
                    2
                )
            );
        } else {
            console.error(`Error: ${(error as Error).message}`);

            if (options.verbose && isVerificationError(error)) {
                console.error(`Code: ${error.code}`);
                console.error(`Stack: ${error.stack}`);
            }
        }

        return exitCode;
    }
}

const entryPoint = process.argv[1];
const isDirectInvocation =
    entryPoint !== undefined && resolve(entryPoint) === resolve(fileURLToPath(import.meta.url));

if (isDirectInvocation) {
    runCli(process.argv.slice(2))
        .then(exitCode => {
            process.exitCode = exitCode;
        })
        .catch((error: unknown) => {
            console.error(`Error: ${(error as Error).message}`);
            process.exitCode = 99;
        });
}
