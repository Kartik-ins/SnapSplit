import { db } from '../db/index.js';
import { expenses, billExtractions, bills } from '../db/schema.js';
import { eq, and, gte, lte, like, sql, desc } from 'drizzle-orm';
import { NotFoundError, ForbiddenError } from '../utils/errors.js';

interface TimelineFilters {
    month?: string;
    search?: string;
    minAmount?: number;
    maxAmount?: number;
    page?: number;
    pageSize?: number;
}

interface ManualExpenseData {
    amount: number;
    merchant: string;
    expenseDate: string;
    notes?: string;
    isShared: boolean;
    groupId?: string;
}

export const expenseService = {
    async getTimeline(userId: string, filters: TimelineFilters) {
        const page = filters.page || 1;
        const pageSize = Math.min(filters.pageSize || 20, 100);
        const offset = (page - 1) * pageSize;

        // Build where conditions
        const conditions = [eq(expenses.userId, userId)];

        if (filters.month) {
            const [year, month] = filters.month.split('-').map(Number);
            const startDate = new Date(year, month - 1, 1);
            const endDate = new Date(year, month, 0);
            conditions.push(gte(expenses.expenseDate, startDate.toISOString().split('T')[0]));
            conditions.push(lte(expenses.expenseDate, endDate.toISOString().split('T')[0]));
        }

        if (filters.search) {
            conditions.push(like(expenses.merchant, `%${filters.search}%`));
        }

        if (filters.minAmount !== undefined) {
            conditions.push(gte(expenses.amount, filters.minAmount.toFixed(2)));
        }

        if (filters.maxAmount !== undefined) {
            conditions.push(lte(expenses.amount, filters.maxAmount.toFixed(2)));
        }

        // Get expenses
        const expensesList = await db.query.expenses.findMany({
            where: and(...conditions),
            with: {
                bill: {
                    with: {
                        extraction: true,
                    },
                },
                group: true,
            },
            orderBy: [desc(expenses.expenseDate), desc(expenses.createdAt)],
            limit: pageSize,
            offset,
        });

        // Get total count
        const [countResult] = await db.select({ count: sql<number>`count(*)` })
            .from(expenses)
            .where(and(...conditions));
        const total = countResult?.count || 0;

        // Get monthly summary
        const summary = await this.getMonthlySummary(userId, filters.month);

        return {
            expenses: expensesList.map(formatExpense),
            pagination: {
                page,
                pageSize,
                total,
            },
            summary,
        };
    },

    async getMonthlySummary(userId: string, month?: string) {
        const conditions = [eq(expenses.userId, userId)];

        if (month) {
            const [year, m] = month.split('-').map(Number);
            const startDate = new Date(year, m - 1, 1);
            const endDate = new Date(year, m, 0);
            conditions.push(gte(expenses.expenseDate, startDate.toISOString().split('T')[0]));
            conditions.push(lte(expenses.expenseDate, endDate.toISOString().split('T')[0]));
        } else {
            // Default to current month
            const now = new Date();
            const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            conditions.push(gte(expenses.expenseDate, startDate.toISOString().split('T')[0]));
            conditions.push(lte(expenses.expenseDate, endDate.toISOString().split('T')[0]));
        }

        const [result] = await db.select({
            total: sql<string>`COALESCE(SUM(${expenses.amount}), 0)`,
            count: sql<number>`count(*)`,
        })
            .from(expenses)
            .where(and(...conditions));

        return {
            monthlyTotal: `$${parseFloat(result?.total || '0').toFixed(2)}`,
            expenseCount: result?.count || 0,
        };
    },

    async getById(userId: string, expenseId: string) {
        const expense = await db.query.expenses.findFirst({
            where: and(eq(expenses.id, expenseId), eq(expenses.userId, userId)),
            with: {
                bill: {
                    with: {
                        extraction: true,
                    },
                },
                group: {
                    with: {
                        members: true,
                    },
                },
                split: {
                    with: {
                        items: {
                            with: {
                                member: true,
                            },
                        },
                    },
                },
            },
        });

        if (!expense) {
            throw new NotFoundError('Expense');
        }

        return formatExpense(expense);
    },

    async createManual(userId: string, data: ManualExpenseData) {
        const [expense] = await db.insert(expenses).values({
            userId,
            amount: data.amount.toFixed(2),
            merchant: data.merchant,
            expenseDate: data.expenseDate,
            notes: data.notes,
            entryType: 'manual',
            isShared: data.isShared,
            groupId: data.groupId,
        }).returning();

        return formatExpense(expense);
    },

    async createFromExtraction(userId: string, extractionId: string, isShared: boolean, groupId?: string) {
        // Get extraction with bill
        const extraction = await db.query.billExtractions.findFirst({
            where: eq(billExtractions.id, extractionId),
            with: {
                bill: true,
            },
        });

        if (!extraction || !extraction.bill) {
            throw new NotFoundError('Extraction');
        }

        if (extraction.bill.userId !== userId) {
            throw new ForbiddenError('Extraction belongs to another user');
        }

        if (!extraction.extractedTotal || !extraction.extractedMerchant || !extraction.extractedDate) {
            throw new Error('Extraction data incomplete');
        }

        const [expense] = await db.insert(expenses).values({
            userId,
            billId: extraction.billId,
            amount: extraction.extractedTotal,
            merchant: extraction.extractedMerchant,
            expenseDate: extraction.extractedDate,
            entryType: 'photo',
            isShared,
            groupId,
        }).returning();

        return formatExpense(expense);
    },

    async update(userId: string, expenseId: string, data: Partial<ManualExpenseData>) {
        // Check ownership
        const existing = await db.query.expenses.findFirst({
            where: and(eq(expenses.id, expenseId), eq(expenses.userId, userId)),
        });

        if (!existing) {
            throw new NotFoundError('Expense');
        }

        const updateData: Record<string, unknown> = { updatedAt: new Date() };
        if (data.amount !== undefined) updateData.amount = data.amount.toFixed(2);
        if (data.merchant !== undefined) updateData.merchant = data.merchant;
        if (data.expenseDate !== undefined) updateData.expenseDate = data.expenseDate;
        if (data.notes !== undefined) updateData.notes = data.notes;

        const [updated] = await db.update(expenses)
            .set(updateData)
            .where(eq(expenses.id, expenseId))
            .returning();

        return formatExpense(updated);
    },

    async delete(userId: string, expenseId: string) {
        const existing = await db.query.expenses.findFirst({
            where: and(eq(expenses.id, expenseId), eq(expenses.userId, userId)),
        });

        if (!existing) {
            throw new NotFoundError('Expense');
        }

        await db.delete(expenses).where(eq(expenses.id, expenseId));
    },
};

function formatExpense(expense: typeof expenses.$inferSelect & { bill?: unknown; group?: unknown; split?: unknown }) {
    const result: Record<string, unknown> = {
        id: expense.id,
        userId: expense.userId,
        billId: expense.billId,
        amount: expense.amount,
        merchant: expense.merchant,
        expenseDate: expense.expenseDate,
        notes: expense.notes,
        entryType: expense.entryType,
        isShared: expense.isShared,
        groupId: expense.groupId,
        createdAt: expense.createdAt.toISOString(),
        updatedAt: expense.updatedAt.toISOString(),
    };

    if (expense.bill) result.bill = expense.bill;
    if (expense.group) result.group = expense.group;
    if (expense.split) result.split = expense.split;

    return result;
}
