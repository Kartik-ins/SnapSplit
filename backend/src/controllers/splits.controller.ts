import type { Request, Response, NextFunction } from 'express';
import { splitService } from '../services/split.service.js';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const splitsController = {
    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { expenseId } = req.params;
            const config = req.body;
            const split = await splitService.createSplit(userId, expenseId, config);
            res.status(201).json(split);
        } catch (error) {
            next(error);
        }
    },

    async getByExpense(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { expenseId } = req.params;
            const split = await splitService.getSplitByExpense(userId, expenseId);
            res.json(split);
        } catch (error) {
            next(error);
        }
    },

    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const data = req.body;
            const split = await splitService.updateSplit(userId, id, data);
            res.json(split);
        } catch (error) {
            next(error);
        }
    },

    async settle(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const split = await splitService.markSettled(userId, id);
            res.json(split);
        } catch (error) {
            next(error);
        }
    },
};
