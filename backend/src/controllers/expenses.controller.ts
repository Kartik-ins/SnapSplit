import type { Request, Response, NextFunction } from 'express';
import { expenseService } from '../services/expense.service.js';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const expensesController = {
    async getTimeline(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const filters = req.query as {
                month?: string;
                search?: string;
                minAmount?: number;
                maxAmount?: number;
                page?: number;
                pageSize?: number;
            };
            const result = await expenseService.getTimeline(userId, filters);
            res.json(result);
        } catch (error) {
            next(error);
        }
    },

    async getMonthlySummary(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const month = req.query.month as string | undefined;
            const summary = await expenseService.getMonthlySummary(userId, month);
            res.json(summary);
        } catch (error) {
            next(error);
        }
    },

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const expense = await expenseService.getById(userId, id);
            res.json(expense);
        } catch (error) {
            next(error);
        }
    },

    async createManual(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const data = req.body;
            const expense = await expenseService.createManual(userId, data);
            res.status(201).json(expense);
        } catch (error) {
            next(error);
        }
    },

    async createFromExtraction(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { extractionId, isShared, groupId } = req.body;
            const expense = await expenseService.createFromExtraction(userId, extractionId, isShared, groupId);
            res.status(201).json(expense);
        } catch (error) {
            next(error);
        }
    },

    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const data = req.body;
            const expense = await expenseService.update(userId, id, data);
            res.json(expense);
        } catch (error) {
            next(error);
        }
    },

    async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            await expenseService.delete(userId, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    },
};
