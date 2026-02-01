import type { Request, Response, NextFunction } from 'express';
import { billService } from '../services/bill.service.js';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const billsController = {
    async upload(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const file = req.file;
            const idempotencyKey = req.body.idempotencyKey || req.headers['x-idempotency-key'];

            if (!file) {
                res.status(400).json({ error: 'VALIDATION_ERROR', message: 'File is required' });
                return;
            }

            const result = await billService.uploadBill(userId, file, idempotencyKey as string);
            res.status(201).json(result);
        } catch (error) {
            next(error);
        }
    },

    async createManual(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const data = req.body;
            const result = await billService.createManualEntry(userId, data);
            res.status(201).json(result);
        } catch (error) {
            next(error);
        }
    },

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const bill = await billService.getBillWithExtraction(userId, id);
            res.json(bill);
        } catch (error) {
            next(error);
        }
    },

    async getStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const status = await billService.getBillStatus(userId, id);
            res.json(status);
        } catch (error) {
            next(error);
        }
    },

    async correctExtraction(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const corrections = req.body;
            const result = await billService.correctExtraction(userId, id, corrections);
            res.json(result);
        } catch (error) {
            next(error);
        }
    },

    async reprocess(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            await billService.reprocessBill(userId, id);
            res.json({ message: 'Reprocessing started' });
        } catch (error) {
            next(error);
        }
    },
};
