import type { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service.js';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const authController = {
    async register(req: Request, res: Response, next: NextFunction) {
        try {
            const { email, password, name } = req.body;
            const result = await authService.register(email, password, name);
            res.status(201).json(result);
        } catch (error) {
            next(error);
        }
    },

    async login(req: Request, res: Response, next: NextFunction) {
        try {
            const { email, password } = req.body;
            const result = await authService.login(email, password);
            res.json(result);
        } catch (error) {
            next(error);
        }
    },

    async getCurrentUser(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const user = await authService.getUserById(userId);
            res.json({ user });
        } catch (error) {
            next(error);
        }
    },

    async updateProfile(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { name } = req.body;
            const user = await authService.updateProfile(userId, { name });
            res.json({ user });
        } catch (error) {
            next(error);
        }
    },

    async changePassword(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { currentPassword, newPassword } = req.body;
            await authService.changePassword(userId, currentPassword, newPassword);
            res.json({ message: 'Password updated successfully' });
        } catch (error) {
            next(error);
        }
    },
    async search(req: Request, res: Response, next: NextFunction) {
        try {
            const { q } = req.query;
            if (typeof q !== 'string' || !q) {
                return res.json([]);
            }
            const users = await authService.search(q);
            res.json(users);
        } catch (error) {
            next(error);
        }
    },};
