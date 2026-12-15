import { readFileSync, readdirSync, statSync } from 'fs';
import { join, basename, extname } from 'path';
import type { MigrationFramework, FrameworkParser } from './models/parser.js';
import type { MigrationOperation, VerificationResult } from './models/migration.js';
import { MigrationAnalyzer } from './analyzer/migration-analyzer.js';
import { 
    LaravelParser, 
    KnexParser, 
    PrismaParser, 
    TypeormParser, 
    AlembicParser,
    SequelizeParser,
    FlywayParser,
    DjangoParser
} from './parsers/migration-parsers.js';
import {
    VerificationError,
    ParsingError,
    FrameworkDetectionError,
    FileAccessError,
    InvalidInputError,
    isVerificationError,
    getErrorCode,
    getExitCode
} from './utils/errors.js';
import {
    GuardrailConfig,
    VerificationFlags,
    DEFAULT_GUARDRAIL_CONFIG,
    mergeConfig,
    validateConfig,
    parseFlags
} from './config/guardrails.js';

export type { 
    MigrationOperationType, 
    MigrationOperation, 
    MigrationFile, 
    VerificationIssue, 
    VerificationResult,
    ColumnDefinition,
    TableDefinition
} from './models/migration.js';

export type { MigrationFramework, ParsedMigration, FrameworkParser } from './models/parser.js';

export type { GuardrailConfig, VerificationFlags };

const PARSERS: FrameworkParser[] = [
    new LaravelParser(),
    new KnexParser(),
    new PrismaParser(),
    new TypeormParser(),
    new AlembicParser(),
    new SequelizeParser(),
    new FlywayParser(),
    new DjangoParser()
];

export class MigrationRollbackVerifier {
    private parserMap: Map<MigrationFramework, FrameworkParser> = new Map();
    private analyzer: MigrationAnalyzer;
    private config: GuardrailConfig;

    constructor(config?: Partial<GuardrailConfig>) {
        for (const parser of PARSERS) {
            this.parserMap.set(parser.framework, parser);
        }
        this.analyzer = new MigrationAnalyzer();
        this.config = mergeConfig(DEFAULT_GUARDRAIL_CONFIG, config || {});
        
        const configErrors = validateConfig(this.config);
        if (configErrors.length > 0) {
            throw new InvalidInputError(
                `Invalid configuration: ${configErrors.join(', ')}`,
                config
            );
        }
    }

    verifyFile(filePath: string, content?: string): VerificationResult {
        if (!filePath || typeof filePath !== 'string') {
            throw new InvalidInputError('File path is required and must be a string', filePath);
        }

        const fileStats = this.validateFileAccess(filePath);
        if (!fileStats) {
            throw new FileAccessError(filePath, 'File does not exist or is not accessible');
        }

        if (fileStats.size > this.config.maxFileSize) {
            throw new FileAccessError(filePath, `File size (${fileStats.size}) exceeds maximum (${this.config.maxFileSize})`);
        }

        const migrationContent = content || this.readFileSafely(filePath);
        
        const parser = this.detectFramework(migrationContent, filePath);
        
        if (!parser) {
            throw new FrameworkDetectionError(migrationContent);
        }

        const parsed = parser.parse(migrationContent, filePath);
        
        const upOps = this.flattenOperations(parsed.upOperations);
        let downOps = this.flattenOperations(parsed.downOperations);

        if (downOps.length === 0 && parsed.supportsNativeRollback === false) {
            downOps = this.resolveRollbackOperations(parser, filePath);
        }

        const result = this.analyzer.verifyRollback(upOps, downOps, filePath, {
            supportsNativeRollback: parsed.supportsNativeRollback !== false
        });
        result.file.framework = parser.framework;
        
        if (this.config.failOnWarning && result.summary.warnings > 0) {
            throw new VerificationError(
                `Verification failed with ${result.summary.warnings} warnings in ${filePath}`,
                'WARNING_THRESHOLD_EXCEEDED',
                1
            );
        }

        if (result.issues.length > this.config.maxIssues) {
            throw new VerificationError(
                `Too many issues (${result.issues.length}) - exceeds maximum of ${this.config.maxIssues}`,
                'MAX_ISSUES_EXCEEDED',
                1
            );
        }
        
        return result;
    }

    verifyDirectory(directoryPath: string, recursive: boolean = true): VerificationResult[] {
        if (!directoryPath || typeof directoryPath !== 'string') {
            throw new InvalidInputError('Directory path is required and must be a string', directoryPath);
        }

        const dirStats = this.validateFileAccess(directoryPath);
        if (!dirStats || !dirStats.isDirectory()) {
            throw new FileAccessError(directoryPath, 'Path is not a directory or does not exist');
        }

        const results: VerificationResult[] = [];
        const files = this.getMigrationFiles(directoryPath, recursive);

        if (files.length > this.config.maxFilesPerDirectory) {
            throw new VerificationError(
                `Too many files (${files.length}) - exceeds maximum of ${this.config.maxFilesPerDirectory}`,
                'MAX_FILES_EXCEEDED',
                1
            );
        }

        for (const filePath of files) {
            try {
                const result = this.verifyFile(filePath);
                results.push(result);
            } catch (error) {
                results.push(this.createErrorResultFromError(filePath, error));
            }
        }

        return results;
    }

    detectFramework(content: string, filePath: string): FrameworkParser | null {
        if (!content || typeof content !== 'string') {
            return null;
        }

        const extensionHint = this.getParserByExtension(extname(filePath).toLowerCase());

        const candidates = PARSERS.filter(
            parser => this.isFrameworkAllowed(parser.framework) && parser.canParse(content, filePath)
        );

        if (candidates.length > 0) {
            return extensionHint && candidates.includes(extensionHint) ? extensionHint : candidates[0];
        }

        return extensionHint;
    }

    getSupportedFrameworks(): MigrationFramework[] {
        return Array.from(this.parserMap.keys());
    }

    getConfig(): GuardrailConfig {
        return { ...this.config };
    }

    private readFileSafely(filePath: string): string {
        try {
            return readFileSync(filePath, 'utf-8');
        } catch (error) {
            throw new FileAccessError(filePath, (error as Error).message);
        }
    }

    private validateFileAccess(filePath: string): ReturnType<typeof statSync> | null {
        try {
            return statSync(filePath);
        } catch {
            return null;
        }
    }

    private isFrameworkAllowed(framework: MigrationFramework): boolean {
        return this.config.allowedFrameworks.includes(framework);
    }

    private getParserByExtension(extension: string): FrameworkParser | null {
        const extensionMap: Record<string, MigrationFramework> = {
            '.php': 'laravel',
            '.js': 'knex',
            '.ts': 'knex',
            '.py': 'alembic',
            '.sql': 'prisma'
        };

        const framework = extensionMap[extension];
        if (!framework || !this.isFrameworkAllowed(framework)) {
            return null;
        }

        return this.parserMap.get(framework) || null;
    }

    private getMigrationFiles(directoryPath: string, recursive: boolean): string[] {
        const files: string[] = [];
        const entries = readdirSync(directoryPath);

        for (const entry of entries) {
            const fullPath = join(directoryPath, entry);
            const stat = statSync(fullPath);

            if (stat.isDirectory() && recursive) {
                files.push(...this.getMigrationFiles(fullPath, recursive));
            } else if (stat.isFile() && this.isMigrationFile(fullPath)) {
                files.push(fullPath);
            }
        }

        return files;
    }

    private isMigrationFile(filePath: string): boolean {
        const fileName = basename(filePath).toLowerCase();
        
        const isMigrationByName = 
            fileName.includes('migration') ||
            fileName.includes('migrator') ||
            fileName.startsWith('_') && fileName.includes('.py');
        
        const extension = extname(filePath).toLowerCase();
        const validExtensions = this.config.allowedExtensions;
        
        return validExtensions.includes(extension) && isMigrationByName;
    }

    /**
     * Frameworks without a native down migration may ship an external rollback
     * script next to the migration file (e.g. Prisma `down.sql`, Flyway `U<version>__*.sql`).
     */
    private resolveRollbackOperations(parser: FrameworkParser, filePath: string): MigrationOperation[] {
        if (!parser.resolveRollbackPath) {
            return [];
        }

        const rollbackPath = parser.resolveRollbackPath(filePath);
        if (!rollbackPath) {
            return [];
        }

        const rollbackStats = this.validateFileAccess(rollbackPath);
        if (!rollbackStats || rollbackStats.size > this.config.maxFileSize) {
            return [];
        }

        try {
            const rollbackContent = this.readFileSafely(rollbackPath);
            const rollbackParsed = parser.parse(rollbackContent, rollbackPath);
            const operations = this.flattenOperations(rollbackParsed.upOperations);

            return operations.length > 0
                ? operations
                : this.flattenOperations(rollbackParsed.downOperations);
        } catch {
            return [];
        }
    }

    private flattenOperations(operations: unknown[]): MigrationOperation[] {        const result: MigrationOperation[] = [];
        
        for (const op of operations) {
            if (Array.isArray(op)) {
                result.push(...this.flattenOperations(op));
            } else if (op && typeof op === 'object') {
                result.push(op as MigrationOperation);
            }
        }
        
        return result;
    }

    private createErrorResult(filePath: string, message: string): VerificationResult {
        return {
            isValid: false,
            file: {
                filePath,
                fileName: basename(filePath),
                framework: 'unknown',
                operations: [],
                rollbackOperations: []
            },
            issues: [{
                severity: 'error',
                code: 'PARSING_ERROR',
                message,
                filePath
            }],
            summary: {
                totalOperations: 0,
                totalRollbackOperations: 0,
                errors: 1,
                warnings: 0,
                info: 0
            }
        };
    }

    private createErrorResultFromError(filePath: string, error: unknown): VerificationResult {
        const message = isVerificationError(error) 
            ? error.message 
            : (error as Error).message;
        
        const code = isVerificationError(error)
            ? error.code
            : 'UNKNOWN_ERROR';

        return {
            isValid: false,
            file: {
                filePath,
                fileName: basename(filePath),
                framework: 'unknown',
                operations: [],
                rollbackOperations: []
            },
            issues: [{
                severity: 'error',
                code,
                message,
                filePath
            }],
            summary: {
                totalOperations: 0,
                totalRollbackOperations: 0,
                errors: 1,
                warnings: 0,
                info: 0
            }
        };
    }
}

export function createVerifier(config?: Partial<GuardrailConfig>): MigrationRollbackVerifier {
    return new MigrationRollbackVerifier(config);
}

export function verifyMigrations(path: string, config?: Partial<GuardrailConfig>): VerificationResult[] {
    const verifier = createVerifier(config);
    
    const stat = statSync(path);
    
    if (stat.isDirectory()) {
        return verifier.verifyDirectory(path);
    } else {
        return [verifier.verifyFile(path)];
    }
}

export function runWithGuardrails(
    path: string,
    flags: VerificationFlags,
    config?: Partial<GuardrailConfig>
): VerificationResult[] {
    const fullConfig = mergeConfig(DEFAULT_GUARDRAIL_CONFIG, {
        enableStrictMode: flags.strict,
        failOnWarning: flags.strict,
        ...config
    });

    try {
        return verifyMigrations(path, fullConfig);
    } catch (error) {
        const exitCode = getExitCode(error);
        if (flags.json) {
            console.error(JSON.stringify({
                error: isVerificationError(error) ? error.toJSON() : (error as Error).message,
                exitCode
            }, null, 2));
        } else {
            console.error(`Error: ${(error as Error).message}`);
            if (flags.verbose && isVerificationError(error)) {
                console.error(`Code: ${error.code}`);
                console.error(`Stack: ${error.stack}`);
            }
        }
        process.exit(exitCode);
    }
}

export { MigrationAnalyzer } from './analyzer/migration-analyzer.js';
export { 
    LaravelParser, 
    KnexParser, 
    PrismaParser, 
    TypeormParser, 
    AlembicParser,
    SequelizeParser,
    FlywayParser,
    DjangoParser
} from './parsers/migration-parsers.js';

export {
    VerificationError,
    ParsingError,
    FrameworkDetectionError,
    FileAccessError,
    InvalidInputError,
    isVerificationError,
    getErrorCode,
    getExitCode
} from './utils/errors.js';

export {
    DEFAULT_GUARDRAIL_CONFIG,
    mergeConfig,
    validateConfig,
    parseFlags
} from './config/guardrails.js';