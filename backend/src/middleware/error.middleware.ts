import type { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError, UploadLimitError, GroupLimitError } from '../utils/errors.js';

export function errorHandler(
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    console.error('Error:', err);

    // Handle known application errors
    if (err instanceof UploadLimitError || err instanceof GroupLimitError) {
        res.status(err.statusCode).json({
            error: err.code,
            message: err.message,
            upgradeUrl: err.upgradeUrl,
        });
        return;
    }

    if (err instanceof ValidationError) {
        res.status(err.statusCode).json({
            error: err.code,
            message: err.message,
            details: err.details,
        });
        return;
    }

    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: err.code,
            message: err.message,
        });
        return;
    }

    // Handle Zod validation errors
    if (err.name === 'ZodError') {
        res.status(400).json({
            error: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: err,
        });
        return;
    }

    // Handle unknown errors
    res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production'
            ? 'An unexpected error occurred'
            : err.message,
    });
}
