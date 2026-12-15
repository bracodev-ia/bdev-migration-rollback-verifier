export interface GuardrailConfig {
    maxFileSize: number;
    maxFilesPerDirectory: number;
    allowedExtensions: string[];
    allowedFrameworks: string[];
    enableStrictMode: boolean;
    failOnWarning: boolean;
    maxIssues: number;
    enableCache: boolean;
    cacheTtlMs: number;
}

export interface VerificationFlags {
    strict?: boolean;
    failFast?: boolean;
    verbose?: boolean;
    json?: boolean;
    cache?: boolean;
}

export const DEFAULT_GUARDRAIL_CONFIG: GuardrailConfig = {
    maxFileSize: 10 * 1024 * 1024,
    maxFilesPerDirectory: 1000,
    allowedExtensions: ['.php', '.js', '.ts', '.py', '.sql'],
    allowedFrameworks: [
        'laravel',
        'knex',
        'prisma',
        'typeorm',
        'alembic',
        'sequelize',
        'flyway',
        'django'
    ],
    enableStrictMode: false,
    failOnWarning: false,
    maxIssues: 100,
    enableCache: false,
    cacheTtlMs: 300000
};

export function mergeConfig(
    base: GuardrailConfig,
    overrides: Partial<GuardrailConfig>
): GuardrailConfig {
    return { ...base, ...overrides };
}

export function validateConfig(config: GuardrailConfig): string[] {
    const errors: string[] = [];

    if (config.maxFileSize <= 0) {
        errors.push('maxFileSize must be greater than 0');
    }
    if (config.maxFilesPerDirectory <= 0) {
        errors.push('maxFilesPerDirectory must be greater than 0');
    }
    if (config.allowedExtensions.length === 0) {
        errors.push('allowedExtensions cannot be empty');
    }
    if (config.maxIssues <= 0) {
        errors.push('maxIssues must be greater than 0');
    }
    if (config.cacheTtlMs < 0) {
        errors.push('cacheTtlMs cannot be negative');
    }

    return errors;
}

export function parseFlags(flags: string[]): VerificationFlags {
    const result: VerificationFlags = {};

    for (const flag of flags) {
        const [key, value] = flag.split('=');
        
        switch (key) {
            case '--strict':
            case '-s':
                result.strict = true;
                break;
            case '--fail-fast':
            case '-f':
                result.failFast = true;
                break;
            case '--verbose':
            case '-v':
                result.verbose = true;
                break;
            case '--json':
            case '-j':
                result.json = true;
                break;
            case '--cache':
            case '-c':
                result.cache = true;
                break;
        }
    }

    return result;
}