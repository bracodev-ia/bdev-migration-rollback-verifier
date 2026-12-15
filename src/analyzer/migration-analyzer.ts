import type { MigrationOperation, MigrationOperationType, VerificationIssue, VerificationResult } from '../models/migration.js';

export class MigrationAnalyzer {
    private destructiveOperations: Set<MigrationOperationType> = new Set([
        'drop_table',
        'drop_column',
        'drop_index',
        'drop_foreign_key',
        'drop_constraint'
    ]);

    private inverseOperations: Record<MigrationOperationType, MigrationOperationType | null> = {
        'create_table': 'drop_table',
        'drop_table': 'create_table',
        'alter_table': null,
        'add_column': 'drop_column',
        'drop_column': 'add_column',
        'modify_column': 'modify_column',
        'add_index': 'drop_index',
        'drop_index': 'add_index',
        'add_foreign_key': 'drop_foreign_key',
        'drop_foreign_key': 'add_foreign_key',
        'rename_table': 'rename_table',
        'rename_column': 'rename_column',
        'add_constraint': 'drop_constraint',
        'drop_constraint': 'add_constraint'
    };

    verifyRollback(
        upOperations: MigrationOperation[],
        downOperations: MigrationOperation[],
        filePath: string,
        options?: { supportsNativeRollback?: boolean }
    ): VerificationResult {
        const issues: VerificationIssue[] = [];

        this.verifySymmetry(upOperations, downOperations, filePath, issues, options);
        this.checkDestructiveOperations(upOperations, filePath, issues);
        this.checkDestructiveOperations(downOperations, filePath, issues);
        this.verifyColumnDefaults(upOperations, filePath, issues);

        const errorCount = issues.filter(i => i.severity === 'error').length;
        const warningCount = issues.filter(i => i.severity === 'warning').length;
        const infoCount = issues.filter(i => i.severity === 'info').length;

        return {
            isValid: errorCount === 0,
            file: {
                filePath,
                fileName: filePath.split('/').pop() || filePath,
                framework: 'unknown',
                operations: upOperations,
                rollbackOperations: downOperations
            },
            issues,
            summary: {
                totalOperations: upOperations.length,
                totalRollbackOperations: downOperations.length,
                errors: errorCount,
                warnings: warningCount,
                info: infoCount
            }
        };
    }

    private verifySymmetry(
        upOps: MigrationOperation[],
        downOps: MigrationOperation[],
        filePath: string,
        issues: VerificationIssue[],
        options?: { supportsNativeRollback?: boolean }
    ): void {
        if (downOps.length === 0 && options?.supportsNativeRollback === false) {
            issues.push({
                severity: 'warning',
                code: 'NO_NATIVE_ROLLBACK',
                message: 'This framework has no native rollback and no rollback script was found next to the migration',
                filePath,
                suggestedFix: 'Add a rollback script (e.g. down.sql, rollback.sql or U<version>__<description>.sql) or document the manual rollback procedure'
            });
            return;
        }

        const upTypes = upOps.map(op => op.type);
        
        const rollbackTables = new Set(
            downOps
                .filter(op => op.type === 'drop_table' && op.tableName)
                .map(op => op.tableName)
        );
        
        for (const upOp of upOps) {
            if (upOp.type === 'add_column' && upOp.tableName && rollbackTables.has(upOp.tableName)) {
                continue;
            }

            const inverseType = this.inverseOperations[upOp.type];
            
            if (!inverseType) {
                continue;
            }

            const hasInverse = this.hasMatchingOperation(downOps, inverseType, upOp);
            
            if (!hasInverse) {
                const tableContext = upOp.tableName ? ` for table "${upOp.tableName}"` : '';
                issues.push({
                    severity: 'error',
                    code: 'MISSING_ROLLBACK',
                    message: `Operation "${upOp.type}"${tableContext} has no corresponding inverse in down()`,
                    filePath,
                    operationType: upOp.type,
                    suggestedFix: this.suggestInverseOperation(upOp, inverseType)
                });
            }
        }

        const criticalDownOps = downOps.filter(op => 
            this.destructiveOperations.has(op.type)
        );
        
        for (const downOp of criticalDownOps) {
            const hasUpInverse = this.hasMatchingOperation(upOps, this.inverseOperations[downOp.type], downOp);
            
            if (!hasUpInverse && downOp.type !== 'create_table') {
                issues.push({
                    severity: 'warning',
                    code: 'UNSAFE_DOWNGRADE',
                    message: `Destructive operation "${downOp.type}" in down() may cause data loss`,
                    filePath,
                    operationType: downOp.type
                });
            }
        }
    }

    private hasMatchingOperation(
        operations: MigrationOperation[],
        targetType: MigrationOperationType | null,
        reference: MigrationOperation
    ): boolean {
        if (!targetType) return false;

        return operations.some(op => {
            if (op.type !== targetType) return false;

            if (op.tableName && reference.tableName) {
                return op.tableName === reference.tableName;
            }

            if (op.columnName && reference.columnName) {
                return op.columnName === reference.columnName;
            }

            if (op.indexName && reference.indexName) {
                return op.indexName === reference.indexName;
            }

            if (op.newTableName && reference.newTableName) {
                return op.newTableName === reference.newTableName;
            }

            return op.type === targetType;
        });
    }

    private hasFullTableRollback(tableName: string | undefined, downOps: MigrationOperation[]): boolean {
        if (!tableName) return false;
        return downOps.some(op => op.type === 'drop_table' && op.tableName === tableName);
    }

    private checkDestructiveOperations(
        operations: MigrationOperation[],
        filePath: string,
        issues: VerificationIssue[]
    ): void {
        for (const op of operations) {
            if (!this.destructiveOperations.has(op.type)) continue;

            const tableContext = op.tableName ? ` on table "${op.tableName}"` : '';
            const columnContext = op.columnName ? ` column "${op.columnName}"` : '';

            let message = `Destructive operation "${op.type}"${tableContext}${columnContext}`;
            
            if (op.type === 'drop_column') {
                message += ' - ensure data is backed up before running this migration';
            } else if (op.type === 'drop_table') {
                message += ' - this will permanently delete all data in the table';
            }

            issues.push({
                severity: 'warning',
                code: 'DESTRUCTIVE_OPERATION',
                message,
                filePath,
                operationType: op.type,
                suggestedFix: this.suggestSaferAlternative(op)
            });
        }
    }

    private verifyColumnDefaults(
        operations: MigrationOperation[],
        filePath: string,
        issues: VerificationIssue[]
    ): void {
        for (const op of operations) {
            if (op.type !== 'add_column' || !op.columnDefinition) continue;

            if (!op.columnDefinition.nullable && !op.columnDefinition.defaultValue) {
                issues.push({
                    severity: 'warning',
                    code: 'MISSING_DEFAULT',
                    message: `Column "${op.columnName}" is NOT NULL without DEFAULT - may cause insert failures`,
                    filePath,
                    operationType: op.type,
                    suggestedFix: 'Add nullable: true or set a defaultValue'
                });
            }
        }
    }

    private suggestInverseOperation(op: MigrationOperation, inverseType: MigrationOperationType): string {
        const tableName = op.tableName || 'table_name';
        
        switch (inverseType) {
            case 'drop_table':
                return `await queryRunner.dropTable('${tableName}')`;
            case 'create_table':
                return `await queryRunner.createTable(...)`;
            case 'add_column':
                return `await queryRunner.addColumn('${tableName}', ...)`;
            case 'drop_column':
                return `await queryRunner.dropColumn('${tableName}', '${op.columnName}')`;
            case 'add_index':
                return `await queryRunner.createIndex(...)`;
            case 'drop_index':
                return `await queryRunner.dropIndex('${tableName}', '${op.indexName}')`;
            case 'add_foreign_key':
                return `await queryRunner.createForeignKey(...)`;
            case 'drop_foreign_key':
                return `await queryRunner.dropForeignKey('${tableName}', '${op.constraintName}')`;
            case 'rename_table':
                return `await queryRunner.renameTable('${op.newTableName}', '${op.tableName}')`;
            default:
                return `Add inverse operation for ${op.type}`;
        }
    }

    private suggestSaferAlternative(op: MigrationOperation): string | undefined {
        switch (op.type) {
            case 'drop_column':
                return 'Consider using soft deletes or a separate archive table instead';
            case 'drop_table':
                return 'Consider renaming the table with a prefix (e.g., _deprecated_) for rollback capability';
            case 'drop_index':
                return 'Ensure the index is not used by any critical query before dropping';
            default:
                return undefined;
        }
    }
}