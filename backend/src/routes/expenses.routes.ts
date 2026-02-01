import { Router } from 'express';
import { z } from 'zod';
import { expensesController } from '../controllers/expenses.controller.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validation.middleware.js';
import { authMiddleware } from '../middleware/auth.middleware.js';

const router = Router();

// Validation schemas
const uuidParamSchema = z.object({
    id: z.string().uuid('Invalid expense ID'),
});

const timelineQuerySchema = z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format').optional(),
    search: z.string().optional(),
    minAmount: z.string().transform(Number).optional(),
    maxAmount: z.string().transform(Number).optional(),
    page: z.string().transform(Number).default('1'),
    pageSize: z.string().transform(Number).default('20'),
});

const manualExpenseSchema = z.object({
    amount: z.number().positive('Amount must be positive'),
    merchant: z.string().min(1, 'Merchant is required'),
    expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    notes: z.string().optional(),
    isShared: z.boolean().default(false),
    groupId: z.union([z.string().uuid(), z.literal('')]).transform(val => val === '' ? undefined : val).optional(),
});

const updateExpenseSchema = z.object({
    amount: z.number().positive().optional(),
    merchant: z.string().min(1).optional(),
    expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: z.string().optional(),
});

const fromExtractionSchema = z.object({
    extractionId: z.string().uuid('Invalid extraction ID'),
    isShared: z.boolean().default(false),
    groupId: z.union([z.string().uuid(), z.literal('')]).transform(val => val === '' ? undefined : val).optional(),
});

// Routes
router.use(authMiddleware);

router.get('/', validateQuery(timelineQuerySchema), expensesController.getTimeline);
router.get('/summary', expensesController.getMonthlySummary);
router.get('/:id', validateParams(uuidParamSchema), expensesController.getById);
router.post('/manual', validateBody(manualExpenseSchema), expensesController.createManual);
router.post('/from-extraction', validateBody(fromExtractionSchema), expensesController.createFromExtraction);
router.put('/:id', validateParams(uuidParamSchema), validateBody(updateExpenseSchema), expensesController.update);
router.delete('/:id', validateParams(uuidParamSchema), expensesController.delete);

export { router as expensesRoutes };
