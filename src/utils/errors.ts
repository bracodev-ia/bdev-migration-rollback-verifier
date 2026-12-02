export class VerificationError extends Error {
    public readonly code: string;
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(message: string, code: string, statusCode: number = 1) {
        super(message);
        this.name = 'VerificationError';
        this.code = code;
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }

    toJSON(): Record<string, unknown> {
        return {
            name: this.name,
            message: this.message,
            code: this.code,
            statusCode: this.statusCode,
            isOperational: this.isOperational,
            stack: this.stack
        };
    }
}

export class ParsingError extends VerificationError {
    public readonly filePath: string;
    public readonly lineNumber?: number;

    constructor(message: string, filePath: string, lineNumber?: number) {
        super(message, 'PARSING_ERROR', 2);
        this.name = 'ParsingError';
        this.filePath = filePath;
        this.lineNumber = lineNumber;
    }
}

export class FrameworkDetectionError extends VerificationError {
    public readonly content: string;

    constructor(content: string) {
        super('Unable to detect migration framework', 'FRAMEWORK_DETECTION_ERROR', 3);
        this.name = 'FrameworkDetectionError';
        this.content = content.substring(0, 200);
    }
}

export class FileAccessError extends VerificationError {
    public readonly filePath: string;
    public readonly reason: string;

    constructor(filePath: string, reason: string) {
        super(`Cannot access file: ${filePath} - ${reason}`, 'FILE_ACCESS_ERROR', 4);
        this.name = 'FileAccessError';
        this.filePath = filePath;
        this.reason = reason;
    }
}

export class InvalidInputError extends VerificationError {
    public readonly input: unknown;

    constructor(message: string, input: unknown) {
        super(message, 'INVALID_INPUT', 5);
        this.name = 'InvalidInputError';
        this.input = typeof input === 'string' ? input.substring(0, 100) : input;
    }
}

export function isVerificationError(error: unknown): error is VerificationError {
    return error instanceof VerificationError;
}

export function getErrorCode(error: unknown): string {
    if (error instanceof VerificationError) {
        return error.code;
    }
    return 'UNKNOWN_ERROR';
}

export function getExitCode(error: unknown): number {
    if (error instanceof VerificationError) {
        return error.statusCode;
    }
    return 99;
}