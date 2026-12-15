import { existsSync, readdirSync } from 'fs';
import { basename, dirname, join } from 'path';
import type { MigrationFramework, ParsedMigration, FrameworkParser } from '../models/parser.js';
import type { MigrationOperation, MigrationOperationType } from '../models/migration.js';
import { extractSqlOperations } from './sql-parser.js';

export class LaravelParser implements FrameworkParser {
    framework: MigrationFramework = 'laravel';

    canParse(content: string): boolean {
        return content.includes('Schema::') || 
               content.includes('Blueprint') ||
               content.includes('Illuminate\\Database\\Migrations');
    }

    parse(content: string, filePath: string): ParsedMigration {
        const upBody = this.extractMethodBody(content, 'up');
        const downBody = this.extractMethodBody(content, 'down');
        
        const versionMatch = filePath.match(/(\d{4}_\d{2}_\d{2}_\d{6})/);
        const descriptionMatch = filePath.match(/\d{14}_(.+?)(?:\.php)?$/);

        return {
            framework: this.framework,
            upOperations: upBody ? [this.extractOperations(upBody)] : [],
            downOperations: downBody ? [this.extractOperations(downBody)] : [],
            metadata: {
                version: versionMatch?.[1] || filePath.split('_')[0],
                timestamp: versionMatch?.[1]?.slice(0, 8),
                description: descriptionMatch?.[1]?.replace(/_/g, ' ')
            }
        };
    }

    private extractMethodBody(content: string, methodName: string): string | null {
        const methodPattern = new RegExp(
            `public\\s+function\\s+${methodName}\\s*\\(\\s*\\)\\s*(?::\\s*[^{;]+)?\\{`,
            'g'
        );
        
        const match = methodPattern.exec(content);
        if (!match) return null;
        
        let braceCount = 1;
        let pos = match.index + match[0].length;
        
        while (pos < content.length && braceCount > 0) {
            if (content[pos] === '{') braceCount++;
            else if (content[pos] === '}') braceCount--;
            pos++;
        }
        
        return content.substring(match.index + match[0].length, pos - 1);
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        const tableName = this.extractTableNameFromFullBody(body);
        
        const createTableMatches = body.matchAll(/(?:Schema::|\$table->)create\(['"](.+?)['"]/g);
        for (const match of createTableMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const dropTableMatches = body.matchAll(/(?:Schema::|\$table->)drop\(['"](.+?)['"]/g);
        for (const match of dropTableMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const dropIfExistsMatches = body.matchAll(/(?:Schema::|\$table->)dropIfExists\(['"](.+?)['"]/g);
        for (const match of dropIfExistsMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const renameTableMatches = body.matchAll(/->rename\(['"](.+?)['"],\s*['"](.+?)['"]\)/g);
        for (const match of renameTableMatches) {
            operations.push({ 
                type: 'rename_table', 
                tableName: match[1], 
                newTableName: match[2] 
            });
        }

        const tableMethods = ['string', 'text', 'integer', 'bigInteger', 'unsignedBigInteger', 'tinyInteger', 'smallInteger', 'mediumInteger', 'bigIncrements', 'increments', 'tinyIncrements', 'smallIncrements', 'mediumIncrements', 'boolean', 'date', 'datetime', 'timestamp', 'timestamps', 'decimal', 'float', 'double', 'json', 'jsonb', 'uuid', 'enum', 'set', 'json', 'jsonb'];
        
        const addColumnMatches = body.matchAll(/\$table->(string|text|integer|bigInteger|unsignedBigInteger|tinyInteger|smallInteger|mediumInteger|bigIncrements|increments|tinyIncrements|smallIncrements|mediumIncrements|boolean|date|datetime|timestamp|timestamps|decimal|float|double|json|jsonb|uuid|enum|set|char)\(['"](.+?)['"]/g);
        for (const match of addColumnMatches) {
            const method = match[1];
            const columnName = match[2];
            
            if (tableMethods.includes(method)) {
                operations.push({ 
                    type: 'add_column', 
                    tableName,
                    columnName 
                });
            }
        }
        
        const dropColumnMatches = body.matchAll(/\$table->dropColumn\(['"](.+?)['"]/g);
        for (const match of dropColumnMatches) {
            operations.push({ 
                type: 'drop_column', 
                tableName,
                columnName: match[1]
            });
        }
        
        const renameColumnMatches = body.matchAll(/\$table->renameColumn\(['"](.+?)['"],\s*['"](.+?)['"]\)/g);
        for (const match of renameColumnMatches) {
            operations.push({ 
                type: 'rename_column', 
                tableName,
                columnName: match[1],
                newColumnName: match[2]
            });
        }

        const addIndexMatches = body.matchAll(/->index\(['"](.+?)['"](?:,\s*['"](.+?)['"])?\)/g);
        for (const match of addIndexMatches) {
            operations.push({ 
                type: 'add_index', 
                tableName,
                indexName: match[2] || undefined
            });
        }

        const dropIndexMatches = body.matchAll(/->dropIndex\(['"](.+?)['"]\)/g);
        for (const match of dropIndexMatches) {
            operations.push({ 
                type: 'drop_index', 
                tableName,
                indexName: match[1]
            });
        }

        const foreignKeyMatches = body.matchAll(/foreign\(['"](.+?)['"]\)/g);
        for (const match of foreignKeyMatches) {
            operations.push({ 
                type: 'add_foreign_key', 
                tableName,
                columnName: match[1]
            });
        }

        return operations;
    }

    private extractTableName(body: string): string | undefined {
        const createMatch = body.match(/(?:Schema::|\$table->)create\(['"](.+?)['"]/);
        if (createMatch) return createMatch[1];
        
        const tableMatch = body.match(/(?:Schema::|\$table->)table\(['"](.+?)['"]/);
        return tableMatch?.[1];
    }

    private extractTableNameFromFullBody(fullBody: string): string | undefined {
        const createMatch = fullBody.match(/(?:Schema::|\$table->)create\(['"](.+?)['"]/);
        if (createMatch) return createMatch[1];
        
        const tableMatches = fullBody.matchAll(/(?:Schema::|\$table->)table\(['"](.+?)['"]/g);
        for (const match of tableMatches) {
            return match[1];
        }
        
        return undefined;
    }
}

export class KnexParser implements FrameworkParser {
    framework: MigrationFramework = 'knex';

    canParse(content: string): boolean {
        return content.includes('knex.schema') ||
               content.includes('knex.') ||
               /exports\.(up|down)\s*=/.test(content) ||
               /export\s+(?:async\s+)?function\s+(?:up|down)\s*\(/.test(content);
    }

    parse(content: string, filePath: string): ParsedMigration {
        const upMatch = content.match(/exports\.up\s*=\s*(?:async\s*)?\(?\s*(?:knex|kx)?\)?\s*=>?\s*\{?([\s\S]*?)(?:\n\s*\}|\nexports\.)/);
        const downMatch = content.match(/exports\.down\s*=\s*(?:async\s*)?\(?\s*(?:knex|kx)?\)?\s*=>?\s*\{?([\s\S]*?)(?:\n\s*\}|\nexports\.)/);
        
        const timestampMatch = filePath.match(/(\d{14})/);

        return {
            framework: this.framework,
            upOperations: upMatch ? [this.extractOperations(upMatch[1])] : [],
            downOperations: downMatch ? [this.extractOperations(downMatch[1])] : [],
            metadata: {
                version: timestampMatch?.[1] || filePath.replace(/\.(js|ts)$/, '').split('_')[0]
            }
        };
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        
        const createMatches = body.matchAll(/\.createTable\(['"](.+?)['"]/g);
        for (const match of createMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const dropMatches = body.matchAll(/\.dropTable\(['"](.+?)['"]/g);
        for (const match of dropMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const dropIfExistsMatches = body.matchAll(/\.dropTableIfExists\(['"](.+?)['"]/g);
        for (const match of dropIfExistsMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const alterMatches = body.matchAll(/\.alterTable\(['"](.+?)['"]/g);
        for (const match of alterMatches) {
            operations.push({ type: 'alter_table', tableName: match[1] });
        }

        const renameMatches = body.matchAll(/\.rename\((?:['"](.+?)['"]|oldName),\s*(?:['"](.+?)['"]|newName)\)/g);
        for (const match of renameMatches) {
            operations.push({ 
                type: 'rename_table', 
                tableName: match[1],
                newTableName: match[2]
            });
        }

        return operations;
    }
}

export class PrismaParser implements FrameworkParser {
    framework: MigrationFramework = 'prisma';

    canParse(content: string): boolean {
        return content.includes('generator client') || 
               content.includes('datasource db') ||
               /^\s*--\s*(CreateTable|AlterTable|DropTable|CreateIndex|DropIndex|AddForeignKey)/m.test(content) ||
               !!content.match(/migration\s+\d+/i);
    }

    parse(content: string, filePath: string): ParsedMigration {
        const descriptionMatch = filePath.match(/\d+_(.+?)(?:\/migration\.sql|\.sql|\.prisma)$/);

        return {
            framework: this.framework,
            upOperations: extractSqlOperations(content),
            downOperations: [],
            supportsNativeRollback: false,
            metadata: {
                description: descriptionMatch?.[1]?.replace(/_/g, ' ')
            }
        };
    }

    resolveRollbackPath(filePath: string): string | null {
        const directory = dirname(filePath);

        for (const candidate of ['down.sql', 'rollback.sql']) {
            const candidatePath = join(directory, candidate);
            if (existsSync(candidatePath)) {
                return candidatePath;
            }
        }

        return null;
    }
}

export class TypeormParser implements FrameworkParser {
    framework: MigrationFramework = 'typeorm';

    canParse(content: string): boolean {
        return content.includes('@Entity') || 
               content.includes('@PrimaryColumn') ||
               content.includes('MigrationInterface') ||
               /class\s+\w+\s+implements\s+Migration/.test(content);
    }

    parse(content: string, filePath: string): ParsedMigration {
        const upMatch = content.match(/async\s+up\(queryRunner: QueryRunner\)\s*:\s*Promise<void>\s*\{([\s\S]*?)\n\s*\}/);
        const downMatch = content.match(/async\s+down\(queryRunner: QueryRunner\)\s*:\s*Promise<void>\s*\{([\s\S]*?)\n\s*\}/);
        
        const classMatch = content.match(/class\s+(\w+)\s+implements\s+Migration/);
        const timestampMatch = filePath.match(/(\d{14})/);

        return {
            framework: this.framework,
            upOperations: upMatch ? [this.extractOperations(upMatch[1])] : [],
            downOperations: downMatch ? [this.extractOperations(downMatch[1])] : [],
            metadata: {
                version: timestampMatch?.[1] || classMatch?.[1],
                description: classMatch?.[1]
            }
        };
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        
        const createTableMatches = body.matchAll(/await\s+queryRunner\.createTable\((?:new\s+)?Table\(\{[\s\S]*?name:\s*['"](.+?)['"]/g);
        for (const match of createTableMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const dropTableMatches = body.matchAll(/await\s+queryRunner\.dropTable\(['"](.+?)['"]/g);
        for (const match of dropTableMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const addColumnMatches = body.matchAll(/await\s+queryRunner\.addColumn\(['"](.+?)['"],\s*(?:new\s+)?Column\([^)]*\)/g);
        for (const match of addColumnMatches) {
            operations.push({ type: 'add_column', tableName: match[1] });
        }

        const dropColumnMatches = body.matchAll(/await\s+queryRunner\.dropColumn\(['"](.+?)['"],\s*['"](.+?)['"]\)/g);
        for (const match of dropColumnMatches) {
            operations.push({ 
                type: 'drop_column', 
                tableName: match[1], 
                columnName: match[2] 
            });
        }

        const addIndexMatches = body.matchAll(/await\s+queryRunner\.createIndex\(['"](.+?)['"],/g);
        for (const match of addIndexMatches) {
            operations.push({ type: 'add_index', tableName: match[1] });
        }

        const dropIndexMatches = body.matchAll(/await\s+queryRunner\.dropIndex\(['"](.+?)['"],/g);
        for (const match of dropIndexMatches) {
            operations.push({ type: 'drop_index', tableName: match[1] });
        }

        return operations;
    }
}

export class AlembicParser implements FrameworkParser {
    framework: MigrationFramework = 'alembic';

    canParse(content: string): boolean {
        return content.includes('def upgrade') || 
               content.includes('def downgrade') ||
               content.includes('op.create_table') ||
               content.includes('op.drop_table');
    }

    parse(content: string, filePath: string): ParsedMigration {
        const upMatch = content.match(/def upgrade\(\):([\s\S]*?)(?=\n\s*def\s+downgrade|\Z)/);
        const downMatch = content.match(/def downgrade\(\):([\s\S]*?)(?=\n\s*(?:def|""" Alembic|\Z))/);
        
        const revisionMatch = filePath.match(/([a-f0-9]+)_(.+?)\.py/);

        return {
            framework: this.framework,
            upOperations: upMatch ? [this.extractOperations(upMatch[1])] : [],
            downOperations: downMatch ? [this.extractOperations(downMatch[1])] : [],
            metadata: {
                version: revisionMatch?.[1],
                description: revisionMatch?.[2]?.replace(/_/g, ' ')
            }
        };
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        
        const createMatches = body.matchAll(/op\.create_table\(['"](.+?)['"]/g);
        for (const match of createMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const dropMatches = body.matchAll(/op\.drop_table\(['"](.+?)['"]/g);
        for (const match of dropMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const addColumnMatches = body.matchAll(/op\.add_column\(['"](.+?)['"],\s*['"](.+?)['"],/g);
        for (const match of addColumnMatches) {
            operations.push({ 
                type: 'add_column', 
                tableName: match[1], 
                columnName: match[2] 
            });
        }

        const dropColumnMatches = body.matchAll(/op\.drop_column\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of dropColumnMatches) {
            operations.push({ 
                type: 'drop_column', 
                tableName: match[1], 
                columnName: match[2] 
            });
        }

        const createIndexMatches = body.matchAll(/op\.create_index\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of createIndexMatches) {
            operations.push({ 
                type: 'add_index', 
                tableName: match[2], 
                indexName: match[1] 
            });
        }

        const dropIndexMatches = body.matchAll(/op\.drop_index\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of dropIndexMatches) {
            operations.push({ 
                type: 'drop_index', 
                tableName: match[2], 
                indexName: match[1] 
            });
        }

        const createFkMatches = body.matchAll(/op\.create_foreign_key\(['"](.+?)['"],\s*['"](.+?)['"],\s*['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of createFkMatches) {
            operations.push({ 
                type: 'add_foreign_key', 
                tableName: match[2],
                constraintName: match[1],
                referencedTable: match[3],
                referencedColumn: match[4]
            });
        }

        const dropFkMatches = body.matchAll(/op\.drop_foreign_key\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of dropFkMatches) {
            operations.push({ 
                type: 'drop_foreign_key', 
                tableName: match[1],
                constraintName: match[2]
            });
        }

        const renameTableMatches = body.matchAll(/op\.rename\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of renameTableMatches) {
            operations.push({ 
                type: 'rename_table', 
                tableName: match[1],
                newTableName: match[2] 
            });
        }

        return operations;
    }
}

export class SequelizeParser implements FrameworkParser {
    framework: MigrationFramework = 'sequelize';

    canParse(content: string): boolean {
        return content.includes('sequelize') && 
               (content.includes('queryInterface') || content.includes('Sequelize'));
    }

    parse(content: string, filePath: string): ParsedMigration {
        const upMatch = content.match(/up\s*:\s*(?:async\s*)?\([^)]*\)\s*=>?\s*\{?([\s\S]*?)(?=\n\s*(?:down|module\.exports|\}))/);
        const downMatch = content.match(/down\s*:\s*(?:async\s*)?\([^)]*\)\s*=>?\s*\{?([\s\S]*?)(?=\n\s*(?:module\.exports|\}))/);
        
        const timestampMatch = filePath.match(/(\d{14})/);

        return {
            framework: this.framework,
            upOperations: upMatch ? [this.extractOperations(upMatch[1])] : [],
            downOperations: downMatch ? [this.extractOperations(downMatch[1])] : [],
            metadata: {
                version: timestampMatch?.[1]
            }
        };
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        
        const createMatches = body.matchAll(/createTable\(['"](.+?)['"]/g);
        for (const match of createMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const dropMatches = body.matchAll(/dropTable\(['"](.+?)['"]/g);
        for (const match of dropMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const addColumnMatches = body.matchAll(/addColumn\s*\(\s*['"](.+?)['"]\s*,\s*['"](.+?)['"]/g);
        for (const match of addColumnMatches) {
            operations.push({ type: 'add_column', tableName: match[1], columnName: match[2] });
        }

        const removeColumnMatches = body.matchAll(/removeColumn\s*\(\s*['"](.+?)['"]\s*,\s*['"](.+?)['"]/g);
        for (const match of removeColumnMatches) {
            operations.push({ type: 'drop_column', tableName: match[1], columnName: match[2] });
        }

        return operations;
    }
}

export class FlywayParser implements FrameworkParser {
    framework: MigrationFramework = 'flyway';

    canParse(content: string, filePath?: string): boolean {
        const fileName = filePath ? basename(filePath) : '';

        if (/^[VU]\d+__.*\.sql$/i.test(fileName)) {
            return true;
        }

        return content.includes('CREATE TABLE') ||
               content.includes('ALTER TABLE');
    }

    parse(content: string, filePath: string): ParsedMigration {
        const versionMatch = filePath.match(/[VU](\d+)__/);

        return {
            framework: this.framework,
            upOperations: extractSqlOperations(content),
            downOperations: [],
            supportsNativeRollback: false,
            metadata: {
                version: versionMatch?.[1]
            }
        };
    }

    resolveRollbackPath(filePath: string): string | null {
        const versionMatch = basename(filePath).match(/^V(\d+)__/i);

        if (!versionMatch) {
            return null;
        }

        const directory = dirname(filePath);
        const candidates = readdirSync(directory).filter(
            entry => new RegExp(`^U${versionMatch[1]}__.*\\.sql$`, 'i').test(entry)
        );

        if (candidates.length === 0) {
            return null;
        }

        return join(directory, candidates.sort()[0]);
    }
}

export class DjangoParser implements FrameworkParser {
    framework: MigrationFramework = 'django';

    canParse(content: string): boolean {
        return content.includes('migrations.Migration') || 
               (content.includes('class Migration') && content.includes('operations ='));
    }

    parse(content: string, filePath: string): ParsedMigration {
        const operationsMatch = content.match(/operations\s*=\s*\[([\s\S]*?)\]/);
        
        const upOperations: MigrationOperation[] = [];
        
        if (operationsMatch) {
            const ops = this.extractOperations(operationsMatch[1]);
            upOperations.push(...ops);
        }

        return {
            framework: this.framework,
            upOperations,
            downOperations: [],
            metadata: {
                description: filePath.replace('.py', '').split('_').slice(3).join(' ')
            }
        };
    }

    private extractOperations(body: string): MigrationOperation[] {
        const operations: MigrationOperation[] = [];
        
        const createTableMatches = body.matchAll(/CreateModel\(['"](.+?)['"]/g);
        for (const match of createTableMatches) {
            operations.push({ type: 'create_table', tableName: match[1] });
        }

        const deleteModelMatches = body.matchAll(/DeleteModel\(['"](.+?)['"]/g);
        for (const match of deleteModelMatches) {
            operations.push({ type: 'drop_table', tableName: match[1] });
        }

        const addFieldMatches = body.matchAll(/AddField\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of addFieldMatches) {
            operations.push({ type: 'add_column', tableName: match[1], columnName: match[2] });
        }

        const alterFieldMatches = body.matchAll(/AlterField\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of alterFieldMatches) {
            operations.push({ type: 'modify_column', tableName: match[1], columnName: match[2] });
        }

        const removeFieldMatches = body.matchAll(/RemoveField\(['"](.+?)['"],\s*['"](.+?)['"]/g);
        for (const match of removeFieldMatches) {
            operations.push({ type: 'drop_column', tableName: match[1], columnName: match[2] });
        }

        const renameFieldMatches = body.matchAll(/RenameField\(['"](.+?)['"],\s*old_name=['"](.+?)['"],\s*new_name=['"](.+?)['"]/g);
        for (const match of renameFieldMatches) {
            operations.push({ 
                type: 'rename_column', 
                tableName: match[1], 
                columnName: match[2], 
                newColumnName: match[3] 
            });
        }

        return operations;
    }
}