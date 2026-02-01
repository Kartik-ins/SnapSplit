// Custom error classes for centralized error handling

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly code: string;

    constructor(message: string, statusCode: number, code: string) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        this.code = code;
        Object.setPrototypeOf(this, AppError.prototype);
    }
}

export class NotFoundError extends AppError {
    constructor(resource: string) {
        super(`${resource} not found`, 404, 'NOT_FOUND');
    }
}

export class ValidationError extends AppError {
    public readonly details: Record<string, string[]>;

    constructor(message: string, details: Record<string, string[]> = {}) {
        super(message, 400, 'VALIDATION_ERROR');
        this.details = details;
    }
}

export class UnauthorizedError extends AppError {
    constructor(message: string = 'Unauthorized') {
        super(message, 401, 'UNAUTHORIZED');
    }
}

export class ForbiddenError extends AppError {
    constructor(message: string = 'Forbidden') {
        super(message, 403, 'FORBIDDEN');
    }
}

export class ConflictError extends AppError {
    constructor(message: string) {
        super(message, 409, 'CONFLICT');
    }
}

export class UploadLimitError extends AppError {
    public readonly upgradeUrl: string;

    constructor() {
        super('Monthly upload limit reached. Upgrade to Pro for unlimited uploads.', 402, 'UPLOAD_LIMIT_REACHED');
        this.upgradeUrl = '/upgrade';
    }
}

export class GroupLimitError extends AppError {
    public readonly upgradeUrl: string;

    constructor() {
        super('Group limit reached. Upgrade to Pro for unlimited groups.', 402, 'GROUP_LIMIT_REACHED');
        this.upgradeUrl = '/upgrade';
    }
}
