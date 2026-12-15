import { describe, it, expect } from 'vitest';
import { extractSqlOperations, unquoteIdentifier } from '../src/parsers/sql-parser';

describe('SQL parser', () => {
    it('should unquote identifiers', () => {
        expect(unquoteIdentifier('"users"')).toBe('users');
        expect(unquoteIdentifier('`users`')).toBe('users');
        expect(unquoteIdentifier('[users]')).toBe('users');
        expect(unquoteIdentifier(' users ')).toBe('users');
    });

    it('should extract table operations', () => {
        const operations = extractSqlOperations(
            'CREATE TABLE IF NOT EXISTS "users" ("id" SERIAL);\nDROP TABLE IF EXISTS "old_users";'
        );

        expect(operations).toEqual([
            { type: 'create_table', tableName: 'users' },
            { type: 'drop_table', tableName: 'old_users' }
        ]);
    });

    it('should extract column operations', () => {
        const operations = extractSqlOperations(
            'ALTER TABLE users ADD COLUMN email VARCHAR(255) NOT NULL;\n' +
            'ALTER TABLE users DROP COLUMN IF EXISTS nickname;'
        );

        expect(operations).toEqual([
            { type: 'add_column', tableName: 'users', columnName: 'email' },
            { type: 'drop_column', tableName: 'users', columnName: 'nickname' }
        ]);
    });

    it('should not treat ADD CONSTRAINT as a column operation', () => {
        const operations = extractSqlOperations(
            'ALTER TABLE users ADD CONSTRAINT users_org_fk FOREIGN KEY (org_id) REFERENCES organizations (id);'
        );

        expect(operations).toEqual([
            {
                type: 'add_foreign_key',
                tableName: 'users',
                constraintName: 'users_org_fk'
            }
        ]);
    });

    it('should attach inline foreign keys to the enclosing table', () => {
        const operations = extractSqlOperations(
            'CREATE TABLE "users" (\n' +
            '  "id" SERIAL NOT NULL,\n' +
            '  CONSTRAINT "users_org_fk" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id")\n' +
            ');'
        );

        expect(operations).toEqual([
            { type: 'create_table', tableName: 'users' },
            {
                type: 'add_foreign_key',
                tableName: 'users',
                constraintName: 'users_org_fk',
                referencedTable: 'organizations'
            }
        ]);
    });

    it('should extract index operations', () => {
        const operations = extractSqlOperations(
            'CREATE UNIQUE INDEX "idx_users_email" ON "users" ("email");\nDROP INDEX IF EXISTS "idx_old";'
        );

        expect(operations).toEqual([
            { type: 'add_index', indexName: 'idx_users_email', tableName: 'users' },
            { type: 'drop_index', indexName: 'idx_old' }
        ]);
    });

    it('should extract rename operations', () => {
        const operations = extractSqlOperations(
            'ALTER TABLE users RENAME TO customers;\nALTER TABLE customers RENAME COLUMN name TO full_name;'
        );

        expect(operations).toEqual([
            { type: 'rename_table', tableName: 'users', newTableName: 'customers' },
            {
                type: 'rename_column',
                tableName: 'customers',
                columnName: 'name',
                newColumnName: 'full_name'
            }
        ]);
    });

    it('should extract column type changes', () => {
        const operations = extractSqlOperations(
            'ALTER TABLE users ALTER COLUMN email TYPE VARCHAR(500);'
        );

        expect(operations).toEqual([
            { type: 'modify_column', tableName: 'users', columnName: 'email' }
        ]);
    });

    it('should keep operations in source order', () => {
        const operations = extractSqlOperations(
            'CREATE TABLE users (id INT);\nALTER TABLE users ADD COLUMN email TEXT;\nCREATE INDEX idx ON users (email);'
        );

        expect(operations.map(operation => operation.type)).toEqual([
            'create_table',
            'add_column',
            'add_index'
        ]);
    });
});
