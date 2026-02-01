import { Router } from 'express';
import { z } from 'zod';
import { splitsController } from '../controllers/splits.controller.js';
import { validateBody, validateParams } from '../middleware/validation.middleware.js';
import { authMiddleware } from '../middleware/auth.middleware.js';

const router = Router();

// Validation schemas
const uuidParamSchema = z.object({
    id: z.string().uuid('Invalid split ID'),
});

const expenseIdParamSchema = z.object({
    expenseId: z.string().uuid('Invalid expense ID'),
});

const createSplitSchema = z.object({
    splitType: z.enum(['equal', 'custom']),
    groupId: z.string().uuid('Invalid group ID'),
    amounts: z.array(z.object({
        memberId: z.string().uuid('Invalid member ID'),
        amount: z.number().positive('Amount must be positive'),
    })).optional(),
});

const updateSplitSchema = z.object({
    splitType: z.enum(['equal', 'custom']).optional(),
    amounts: z.array(z.object({
        memberId: z.string().uuid(),
        amount: z.number().positive(),
    })).optional(),
});

// Routes
router.use(authMiddleware);

router.post('/expense/:expenseId', validateParams(expenseIdParamSchema), validateBody(createSplitSchema), splitsController.create);
router.get('/expense/:expenseId', validateParams(expenseIdParamSchema), splitsController.getByExpense);
router.put('/:id', validateParams(uuidParamSchema), validateBody(updateSplitSchema), splitsController.update);
router.post('/:id/settle', validateParams(uuidParamSchema), splitsController.settle);

export { router as splitsRoutes };
