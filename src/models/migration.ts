export type MigrationOperationType =
    | 'create_table'
    | 'drop_table'
    | 'alter_table'
    | 'add_column'
    | 'drop_column'
    | 'modify_column'
    | 'add_index'
    | 'drop_index'
    | 'add_foreign_key'
    | 'drop_foreign_key'
    | 'rename_table'
    | 'rename_column'
    | 'add_constraint'
    | 'drop_constraint';

export interface ColumnDefinition {
    name: string;
    type: string;
    nullable: boolean;
    defaultValue: unknown;
    primaryKey: boolean;
    unique: boolean;
    references?: string;
    onDelete?: string;
    onUpdate?: string;
}

export interface TableDefinition {
    name: string;
    columns: Map<string, ColumnDefinition>;
    indexes: string[];
    foreignKeys: string[];
}

export interface MigrationOperation {
    type: MigrationOperationType;
    tableName?: string;
    columnName?: string;
    columnDefinition?: ColumnDefinition;
    oldColumnDefinition?: ColumnDefinition;
    newTableName?: string;
    newColumnName?: string;
    indexName?: string;
    constraintName?: string;
    referencedTable?: string;
    referencedColumn?: string;
    rawSql?: string;
}

export interface MigrationFile {
    filePath: string;
    fileName: string;
    framework: string;
    version?: string;
    timestamp?: string;
    operations: MigrationOperation[];
    rollbackOperations: MigrationOperation[];
}

export interface VerificationIssue {
    severity: 'error' | 'warning' | 'info';
    code: string;
    message: string;
    filePath: string;
    operationType?: MigrationOperationType;
    suggestedFix?: string;
}

export interface VerificationResult {
    isValid: boolean;
    file: MigrationFile;
    issues: VerificationIssue[];
    summary: {
        totalOperations: number;
        totalRollbackOperations: number;
        errors: number;
        warnings: number;
        info: number;
    };
}