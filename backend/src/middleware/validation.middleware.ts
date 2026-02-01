import type { Request, Response, NextFunction } from 'express';
import { z, type ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors.js';

export function validateBody<T extends ZodSchema>(schema: T) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        try {
            req.body = schema.parse(req.body);
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const details: Record<string, string[]> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    if (!details[path]) {
                        details[path] = [];
                    }
                    details[path].push(err.message);
                });
                next(new ValidationError('Validation failed', details));
            } else {
                next(error);
            }
        }
    };
}

export function validateQuery<T extends ZodSchema>(schema: T) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        try {
            req.query = schema.parse(req.query);
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const details: Record<string, string[]> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    if (!details[path]) {
                        details[path] = [];
                    }
                    details[path].push(err.message);
                });
                next(new ValidationError('Query validation failed', details));
            } else {
                next(error);
            }
        }
    };
}

export function validateParams<T extends ZodSchema>(schema: T) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        try {
            req.params = schema.parse(req.params);
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const details: Record<string, string[]> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    if (!details[path]) {
                        details[path] = [];
                    }
                    details[path].push(err.message);
                });
                next(new ValidationError('Path parameters validation failed', details));
            } else {
                next(error);
            }
        }
    };
}
