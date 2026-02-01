import { Router } from 'express';
import { z } from 'zod';
import { groupsController } from '../controllers/groups.controller.js';
import { validateBody, validateParams } from '../middleware/validation.middleware.js';
import { authMiddleware } from '../middleware/auth.middleware.js';

const router = Router();

// Validation schemas
const uuidParamSchema = z.object({
    id: z.string().uuid('Invalid group ID'),
});

const memberIdParamSchema = z.object({
    id: z.string().uuid('Invalid group ID'),
    memberId: z.string().uuid('Invalid member ID'),
});

const createGroupSchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
    description: z.string().max(500).optional(),
    members: z.array(z.object({
        name: z.string().min(1, 'Member name is required'),
        email: z.string().email().optional(),
        userId: z.string().uuid().optional(),
    })).optional(),
});

const updateGroupSchema = z.object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().max(500).optional(),
});

const addMemberSchema = z.object({
    name: z.string().min(1, 'Member name is required'),
    email: z.string().email().optional(),
    userId: z.string().uuid().optional(),
});

const settlementSchema = z.object({
    from: z.string().min(1, 'From member name is required'),
    to: z.string().min(1, 'To member name is required'),
    amount: z.number().positive('Amount must be positive'),
});

// Routes
router.use(authMiddleware);

router.get('/', groupsController.getAll);
router.post('/', validateBody(createGroupSchema), groupsController.create);
router.get('/:id', validateParams(uuidParamSchema), groupsController.getById);
router.put('/:id', validateParams(uuidParamSchema), validateBody(updateGroupSchema), groupsController.update);
router.delete('/:id', validateParams(uuidParamSchema), groupsController.delete);
router.post('/:id/members', validateParams(uuidParamSchema), validateBody(addMemberSchema), groupsController.addMember);
router.delete('/:id/members/:memberId', validateParams(memberIdParamSchema), groupsController.removeMember);
router.get('/:id/balances', validateParams(uuidParamSchema), groupsController.getBalances);
router.post('/:id/settle', validateParams(uuidParamSchema), validateBody(settlementSchema), groupsController.recordSettlement);

export { router as groupsRoutes };

