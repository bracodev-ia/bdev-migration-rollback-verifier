import { readFileSync, readdirSync, statSync } from 'fs';
import { join, basename, extname } from 'path';
import type { MigrationFramework, FrameworkParser } from './models/parser';
import type { MigrationOperation, VerificationResult } from './models/migration';
import { MigrationAnalyzer } from './analyzer/migration-analyzer';
import { 
    LaravelParser, 
    KnexParser, 
    PrismaParser, 
    TypeormParser, 
    AlembicParser 
} from './parsers/migration-parsers';

export type { 
    MigrationOperationType, 
    MigrationOperation, 
    MigrationFile, 
    VerificationIssue, 
    VerificationResult,
    ColumnDefinition,
    TableDefinition
} from './models/migration';

export type { MigrationFramework, ParsedMigration, FrameworkParser } from './models/parser';

const PARSERS: FrameworkParser[] = [
    new LaravelParser(),
    new KnexParser(),
    new PrismaParser(),
    new TypeormParser(),
    new AlembicParser()
];

export class MigrationRollbackVerifier {
    private parserMap: Map<MigrationFramework, FrameworkParser> = new Map();
    private analyzer: MigrationAnalyzer;

    constructor() {
        for (const parser of PARSERS) {
            this.parserMap.set(parser.framework, parser);
        }
        this.analyzer = new MigrationAnalyzer();
    }

    verifyFile(filePath: string, content?: string): VerificationResult {
        const migrationContent = content || readFileSync(filePath, 'utf-8');
        
        const parser = this.detectFramework(migrationContent, filePath);
        
        if (!parser) {
            return this.createErrorResult(
                filePath, 
                'Unable to detect migration framework'
            );
        }

        const parsed = parser.parse(migrationContent, filePath);
        
        const upOps = this.flattenOperations(parsed.upOperations);
        const downOps = this.flattenOperations(parsed.downOperations);

        const result = this.analyzer.verifyRollback(upOps, downOps, filePath);
        result.file.framework = parser.framework;
        
        return result;
    }

    verifyDirectory(directoryPath: string, recursive: boolean = true): VerificationResult[] {
        const results: VerificationResult[] = [];
        const files = this.getMigrationFiles(directoryPath, recursive);

        for (const filePath of files) {
            try {
                const result = this.verifyFile(filePath);
                results.push(result);
            } catch (error) {
                results.push(this.createErrorResult(
                    filePath, 
                    error instanceof Error ? error.message : 'Unknown error'
                ));
            }
        }

        return results;
    }

    detectFramework(content: string, filePath: string): FrameworkParser | null {
        const extension = extname(filePath).toLowerCase();
        const parserByExt = this.getParserByExtension(extension);
        
        if (parserByExt) {
            return parserByExt;
        }

        for (const parser of PARSERS) {
            if (parser.canParse(content, filePath)) {
                return parser;
            }
        }

        return null;
    }

    getSupportedFrameworks(): MigrationFramework[] {
        return Array.from(this.parserMap.keys());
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
        return framework ? this.parserMap.get(framework) || null : null;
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
        const migrationsDirNames = [
            'migrations',
            'database/migrations',
            'db/migrations',
            'data/migrations'
        ];
        
        const fileName = basename(filePath).toLowerCase();
        
        const isMigrationByName = 
            fileName.includes('migration') ||
            fileName.includes('migrator') ||
            fileName.startsWith('_') && fileName.includes('.py');
        
        const extension = extname(filePath).toLowerCase();
        const validExtensions = ['.php', '.js', '.ts', '.py', '.sql'];
        
        return validExtensions.includes(extension) && isMigrationByName;
    }

    private flattenOperations(operations: unknown[]): MigrationOperation[] {
        const result: MigrationOperation[] = [];
        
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
}

export function createVerifier(): MigrationRollbackVerifier {
    return new MigrationRollbackVerifier();
}

export function verifyMigrations(path: string): VerificationResult[] {
    const verifier = createVerifier();
    
    const stat = statSync(path);
    
    if (stat.isDirectory()) {
        return verifier.verifyDirectory(path);
    } else {
        return [verifier.verifyFile(path)];
    }
}

export { MigrationAnalyzer } from './analyzer/migration-analyzer';
export { 
    LaravelParser, 
    KnexParser, 
    PrismaParser, 
    TypeormParser, 
    AlembicParser 
} from './parsers/migration-parsers';