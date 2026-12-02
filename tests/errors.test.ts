import { describe, it, expect, beforeEach } from 'vitest';
import {
    VerificationError,
    ParsingError,
    FrameworkDetectionError,
    FileAccessError,
    InvalidInputError,
    isVerificationError,
    getErrorCode,
    getExitCode
} from '../src/utils/errors';

describe('Error Classes', () => {
    describe('VerificationError', () => {
        it('should create error with code and statusCode', () => {
            const error = new VerificationError('Test error', 'TEST_CODE', 1);
            
            expect(error.message).toBe('Test error');
            expect(error.code).toBe('TEST_CODE');
            expect(error.statusCode).toBe(1);
            expect(error.isOperational).toBe(true);
        });

        it('should have correct name', () => {
            const error = new VerificationError('Test', 'CODE');
            expect(error.name).toBe('VerificationError');
        });

        it('should serialize to JSON correctly', () => {
            const error = new VerificationError('Test', 'CODE', 2);
            const json = error.toJSON();
            
            expect(json.name).toBe('VerificationError');
            expect(json.code).toBe('CODE');
            expect(json.statusCode).toBe(2);
            expect(json.isOperational).toBe(true);
        });
    });

    describe('ParsingError', () => {
        it('should include file path', () => {
            const error = new ParsingError('Parse failed', '/path/to/file.php', 42);
            
            expect(error.filePath).toBe('/path/to/file.php');
            expect(error.lineNumber).toBe(42);
            expect(error.statusCode).toBe(2);
        });
    });

    describe('FrameworkDetectionError', () => {
        it('should truncate content', () => {
            const longContent = 'a'.repeat(500);
            const error = new FrameworkDetectionError(longContent);
            
            expect(error.content.length).toBeLessThanOrEqual(200);
        });
    });

    describe('FileAccessError', () => {
        it('should include reason', () => {
            const error = new FileAccessError('/path', 'Permission denied');
            
            expect(error.filePath).toBe('/path');
            expect(error.reason).toBe('Permission denied');
        });
    });

    describe('InvalidInputError', () => {
        it('should truncate long input', () => {
            const longInput = 'x'.repeat(200);
            const error = new InvalidInputError('Invalid', longInput);
            
            expect(error.input).toBe('x'.repeat(100));
        });
    });
});

describe('Error Utilities', () => {
    describe('isVerificationError', () => {
        it('should return true for VerificationError', () => {
            const error = new VerificationError('Test', 'CODE');
            expect(isVerificationError(error)).toBe(true);
        });

        it('should return true for subclasses', () => {
            const error = new ParsingError('Test', 'file');
            expect(isVerificationError(error)).toBe(true);
        });

        it('should return false for regular Error', () => {
            const error = new Error('Test');
            expect(isVerificationError(error)).toBe(false);
        });

        it('should return false for null', () => {
            expect(isVerificationError(null)).toBe(false);
        });
    });

    describe('getErrorCode', () => {
        it('should return code from VerificationError', () => {
            const error = new VerificationError('Test', 'ERROR_CODE');
            expect(getErrorCode(error)).toBe('ERROR_CODE');
        });

        it('should return UNKNOWN_ERROR for regular Error', () => {
            const error = new Error('Test');
            expect(getErrorCode(error)).toBe('UNKNOWN_ERROR');
        });
    });

    describe('getExitCode', () => {
        it('should return statusCode from VerificationError', () => {
            const error = new VerificationError('Test', 'CODE', 5);
            expect(getExitCode(error)).toBe(5);
        });

        it('should return 99 for regular Error', () => {
            const error = new Error('Test');
            expect(getExitCode(error)).toBe(99);
        });
    });
});