import { Router } from 'express';
import { z } from 'zod';
import { billsController } from '../controllers/bills.controller.js';
import { validateBody, validateParams } from '../middleware/validation.middleware.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Multer configuration
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, process.env.UPLOAD_DIR || './uploads');
    },
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
    },
    fileFilter: (_req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and PDF are allowed.'));
        }
    },
});

// Validation schemas
const uuidParamSchema = z.object({
    id: z.string().uuid('Invalid bill ID'),
});

const correctionSchema = z.object({
    extractedTotal: z.string().optional(),
    extractedMerchant: z.string().optional(),
    extractedDate: z.string().optional(),
});

const manualBillSchema = z.object({
    total: z.number().positive('Total must be positive'),
    merchant: z.string().min(1, 'Merchant is required'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
});

// Routes
router.use(authMiddleware);

router.post('/upload', upload.single('file'), billsController.upload);
router.post('/manual', validateBody(manualBillSchema), billsController.createManual);
router.get('/:id', validateParams(uuidParamSchema), billsController.getById);
router.get('/:id/status', validateParams(uuidParamSchema), billsController.getStatus);
router.put('/:id/extraction', validateParams(uuidParamSchema), validateBody(correctionSchema), billsController.correctExtraction);
router.post('/:id/reprocess', validateParams(uuidParamSchema), billsController.reprocess);

export { router as billsRoutes };
