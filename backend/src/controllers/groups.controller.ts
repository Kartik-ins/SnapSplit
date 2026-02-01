import type { Request, Response, NextFunction } from 'express';
import { groupService } from '../services/group.service.js';
import { splitService } from '../services/split.service.js';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const groupsController = {
    async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const groups = await groupService.getGroupsForUser(userId);
            res.json({ groups });
        } catch (error) {
            next(error);
        }
    },

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const data = req.body;
            const group = await groupService.createGroup(userId, data);
            res.status(201).json(group);
        } catch (error) {
            next(error);
        }
    },

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const group = await groupService.getGroup(userId, id);
            res.json(group);
        } catch (error) {
            next(error);
        }
    },

    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const data = req.body;
            const group = await groupService.updateGroup(userId, id, data);
            res.json(group);
        } catch (error) {
            next(error);
        }
    },

    async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            await groupService.deleteGroup(userId, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    },

    async addMember(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const memberData = req.body;
            const member = await groupService.addMember(userId, id, memberData);
            res.status(201).json(member);
        } catch (error) {
            next(error);
        }
    },

    async removeMember(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id, memberId } = req.params;
            await groupService.removeMember(userId, id, memberId);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    },

    async getBalances(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const balances = await splitService.computeGroupBalances(userId, id);
            res.json(balances);
        } catch (error) {
            next(error);
        }
    },

    async recordSettlement(req: Request, res: Response, next: NextFunction) {
        try {
            const { userId } = req as AuthenticatedRequest;
            const { id } = req.params;
            const { from, to, amount } = req.body;
            const settlement = await splitService.recordSettlement(userId, id, from, to, amount);
            res.status(201).json(settlement);
        } catch (error) {
            next(error);
        }
    },
};
