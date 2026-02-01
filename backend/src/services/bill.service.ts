import { db } from '../db/index.js';
import { bills, billExtractions, users } from '../db/schema.js';
import { eq, and, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { NotFoundError, ForbiddenError, UploadLimitError, ConflictError } from '../utils/errors.js';
import { extractionService } from './extraction.service.js';

const FREE_TIER_MONTHLY_LIMIT = 10;

export const billService = {
    async uploadBill(userId: string, file: Express.Multer.File, idempotencyKey?: string) {
        // Check upload limits for free users
        await checkUploadLimit(userId);

        // Handle idempotency
        const key = idempotencyKey || uuidv4();
        const existingBill = await db.query.bills.findFirst({
            where: eq(bills.idempotencyKey, key),
        });

        if (existingBill) {
            if (existingBill.userId !== userId) {
                throw new ForbiddenError('Bill belongs to another user');
            }
            return {
                id: existingBill.id,
                status: existingBill.status,
                message: 'Bill already uploaded',
                estimatedTime: 0,
            };
        }

        // Determine file type
        const fileType = file.mimetype === 'application/pdf' ? 'pdf' : 'image';

        // Create bill record
        const [newBill] = await db.insert(bills).values({
            userId,
            filePath: file.path,
            fileType,
            idempotencyKey: key,
            status: 'pending',
        }).returning();

        // Increment monthly uploads
        await db.update(users)
            .set({ monthlyUploads: sql`${users.monthlyUploads} + 1` })
            .where(eq(users.id, userId));

        // Start async processing
        setImmediate(() => {
            processAsync(newBill.id, file.path, fileType);
        });

        return {
            id: newBill.id,
            status: 'pending' as const,
            message: 'Bill uploaded. Processing will begin shortly.',
            estimatedTime: 5000,
        };
    },

    async createManualEntry(userId: string, data: {
        total: number;
        merchant: string;
        date: string;
    }) {
        // Create a "virtual" bill for manual entries
        const [newBill] = await db.insert(bills).values({
            userId,
            filePath: 'manual-entry',
            fileType: 'image',
            idempotencyKey: uuidv4(),
            status: 'completed',
        }).returning();

        // Create extraction with manual data
        const [extraction] = await db.insert(billExtractions).values({
            billId: newBill.id,
            extractedTotal: data.total.toFixed(2),
            extractedMerchant: data.merchant,
            extractedDate: data.date,
            confidenceScore: '1.00',
            isManual: true,
        }).returning();

        return {
            bill: newBill,
            extraction,
        };
    },

    async getBillWithExtraction(userId: string, billId: string) {
        const bill = await db.query.bills.findFirst({
            where: and(eq(bills.id, billId), eq(bills.userId, userId)),
            with: {
                extraction: true,
            },
        });

        if (!bill) {
            throw new NotFoundError('Bill');
        }

        return bill;
    },

    async getBillStatus(userId: string, billId: string) {
        const bill = await db.query.bills.findFirst({
            where: and(eq(bills.id, billId), eq(bills.userId, userId)),
        });

        if (!bill) {
            throw new NotFoundError('Bill');
        }

        return {
            id: bill.id,
            status: bill.status,
        };
    },

    async correctExtraction(userId: string, billId: string, corrections: {
        extractedTotal?: string;
        extractedMerchant?: string;
        extractedDate?: string;
    }) {
        const bill = await db.query.bills.findFirst({
            where: and(eq(bills.id, billId), eq(bills.userId, userId)),
            with: { extraction: true },
        });

        if (!bill) {
            throw new NotFoundError('Bill');
        }

        if (!bill.extraction) {
            throw new NotFoundError('Extraction');
        }

        const [updated] = await db.update(billExtractions)
            .set({
                ...corrections,
                isManual: true,
                updatedAt: new Date(),
            })
            .where(eq(billExtractions.id, bill.extraction.id))
            .returning();

        return updated;
    },

    async reprocessBill(userId: string, billId: string) {
        const bill = await db.query.bills.findFirst({
            where: and(eq(bills.id, billId), eq(bills.userId, userId)),
        });

        if (!bill) {
            throw new NotFoundError('Bill');
        }

        if (bill.filePath === 'manual-entry') {
            throw new ConflictError('Cannot reprocess manual entries');
        }

        // Update status to processing
        await db.update(bills)
            .set({ status: 'processing' })
            .where(eq(bills.id, billId));

        // Start async reprocessing
        setImmediate(() => {
            processAsync(billId, bill.filePath, bill.fileType);
        });
    },
};

async function checkUploadLimit(userId: string) {
    const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
    });

    if (!user) {
        throw new NotFoundError('User');
    }

    if (user.tier === 'free' && parseInt(user.monthlyUploads, 10) >= FREE_TIER_MONTHLY_LIMIT) {
        throw new UploadLimitError();
    }
}

async function processAsync(billId: string, filePath: string, fileType: 'image' | 'pdf') {
    try {
        // Update status
        await db.update(bills)
            .set({ status: 'processing' })
            .where(eq(bills.id, billId));

        // Run extraction
        const extraction = await extractionService.extractFromFile(filePath, fileType);

        // Check if extraction already exists (reprocessing)
        const existingExtraction = await db.query.billExtractions.findFirst({
            where: eq(billExtractions.billId, billId),
        });

        if (existingExtraction) {
            // Update existing
            await db.update(billExtractions)
                .set({
                    extractedTotal: extraction.total,
                    extractedMerchant: extraction.merchant,
                    extractedDate: extraction.date,
                    lineItems: extraction.lineItems,
                    confidenceScore: extraction.confidence.toFixed(2),
                    isManual: false,
                    updatedAt: new Date(),
                })
                .where(eq(billExtractions.id, existingExtraction.id));
        } else {
            // Create new
            await db.insert(billExtractions).values({
                billId,
                extractedTotal: extraction.total,
                extractedMerchant: extraction.merchant,
                extractedDate: extraction.date,
                lineItems: extraction.lineItems,
                confidenceScore: extraction.confidence.toFixed(2),
                isManual: false,
            });
        }

        // Update bill status
        await db.update(bills)
            .set({ status: 'completed' })
            .where(eq(bills.id, billId));

    } catch (error) {
        console.error('Bill processing failed:', error);
        await db.update(bills)
            .set({ status: 'failed' })
            .where(eq(bills.id, billId));
    }
}
