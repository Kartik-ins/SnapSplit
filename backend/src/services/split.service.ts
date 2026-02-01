import { db } from '../db/index.js';
import { splits, splitItems, expenses, groupMembers, groups, settlements } from '../db/schema.js';
import { eq, and } from 'drizzle-orm';
import { NotFoundError, ForbiddenError, ValidationError } from '../utils/errors.js';
import { fromDollars, divideEqually, fromDecimalString, validateSum } from '../utils/money.js';

interface CreateSplitConfig {
    splitType: 'equal' | 'custom';
    groupId: string;
    amounts?: { memberId: string; amount: number }[];
}

export const splitService = {
    async createSplit(userId: string, expenseId: string, config: CreateSplitConfig) {
        // Get expense
        const expense = await db.query.expenses.findFirst({
            where: eq(expenses.id, expenseId),
        });

        if (!expense) {
            throw new NotFoundError('Expense');
        }

        if (expense.userId !== userId) {
            throw new ForbiddenError('Not your expense');
        }

        // Get group members
        const members = await db.query.groupMembers.findMany({
            where: eq(groupMembers.groupId, config.groupId),
        });

        if (members.length === 0) {
            throw new ValidationError('Group has no members');
        }

        // Create split
        const [newSplit] = await db.insert(splits).values({
            expenseId,
            splitType: config.splitType,
        }).returning();

        // Calculate amounts
        const totalAmount = fromDecimalString(expense.amount);
        let splitAmounts: { memberId: string; amount: number }[];

        if (config.splitType === 'equal') {
            const equalAmounts = divideEqually(totalAmount, members.length);
            splitAmounts = members.map((member, index) => ({
                memberId: member.id,
                amount: equalAmounts[index].cents / 100,
            }));
        } else {
            if (!config.amounts || config.amounts.length === 0) {
                throw new ValidationError('Custom split requires amounts');
            }

            // Validate sum equals total
            const customAmounts = config.amounts.map(a => fromDollars(a.amount));
            if (!validateSum(customAmounts, totalAmount)) {
                throw new ValidationError('Split amounts must equal expense total');
            }

            splitAmounts = config.amounts;
        }

        // Find payer's member ID
        const payerMembership = await db.query.groupMembers.findFirst({
            where: and(
                eq(groupMembers.groupId, config.groupId),
                eq(groupMembers.userId, userId)
            ),
        });

        // Create split items
        await db.insert(splitItems).values(
            splitAmounts.map(sa => ({
                splitId: newSplit.id,
                memberId: sa.memberId,
                amount: sa.amount.toFixed(2),
                isPaid: payerMembership?.id === sa.memberId, // Payer's share is already paid
            }))
        );

        // Update expense as shared
        await db.update(expenses)
            .set({
                isShared: true,
                groupId: config.groupId,
                updatedAt: new Date(),
            })
            .where(eq(expenses.id, expenseId));

        return this.getSplitByExpense(userId, expenseId);
    },

    async getSplitByExpense(userId: string, expenseId: string) {
        const expense = await db.query.expenses.findFirst({
            where: eq(expenses.id, expenseId),
            with: {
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

        if (expense.userId !== userId) {
            throw new ForbiddenError('Not your expense');
        }

        if (!expense.split) {
            return null;
        }

        return {
            id: expense.split.id,
            expenseId: expense.split.expenseId,
            splitType: expense.split.splitType,
            isSettled: expense.split.isSettled,
            settledAt: expense.split.settledAt?.toISOString() || null,
            createdAt: expense.split.createdAt.toISOString(),
            items: expense.split.items.map(item => ({
                id: item.id,
                memberId: item.memberId,
                memberName: item.member?.name || 'Unknown',
                amount: item.amount,
                isPaid: item.isPaid,
                paidAt: item.paidAt?.toISOString() || null,
            })),
        };
    },

    async updateSplit(userId: string, splitId: string, data: {
        splitType?: 'equal' | 'custom';
        amounts?: { memberId: string; amount: number }[];
    }) {
        // Get split with expense
        const split = await db.query.splits.findFirst({
            where: eq(splits.id, splitId),
            with: {
                expense: true,
                items: true,
            },
        });

        if (!split) {
            throw new NotFoundError('Split');
        }

        if (split.expense.userId !== userId) {
            throw new ForbiddenError('Not your split');
        }

        if (split.isSettled) {
            throw new ValidationError('Cannot update settled split');
        }

        // Update split type if provided
        if (data.splitType) {
            await db.update(splits)
                .set({ splitType: data.splitType })
                .where(eq(splits.id, splitId));
        }

        // Update amounts if provided
        if (data.amounts) {
            const totalAmount = fromDecimalString(split.expense.amount);
            const customAmounts = data.amounts.map(a => fromDollars(a.amount));

            if (!validateSum(customAmounts, totalAmount)) {
                throw new ValidationError('Split amounts must equal expense total');
            }

            // Delete existing items and recreate
            await db.delete(splitItems).where(eq(splitItems.splitId, splitId));

            await db.insert(splitItems).values(
                data.amounts.map(sa => ({
                    splitId,
                    memberId: sa.memberId,
                    amount: sa.amount.toFixed(2),
                }))
            );
        }

        return this.getSplitByExpense(userId, split.expense.id);
    },

    async markSettled(userId: string, splitId: string) {
        const split = await db.query.splits.findFirst({
            where: eq(splits.id, splitId),
            with: { expense: true },
        });

        if (!split) {
            throw new NotFoundError('Split');
        }

        if (split.expense.userId !== userId) {
            throw new ForbiddenError('Not your split');
        }

        const [updated] = await db.update(splits)
            .set({
                isSettled: true,
                settledAt: new Date(),
            })
            .where(eq(splits.id, splitId))
            .returning();

        // Mark all items as paid
        await db.update(splitItems)
            .set({ isPaid: true, paidAt: new Date() })
            .where(eq(splitItems.splitId, splitId));

        return this.getSplitByExpense(userId, split.expense.id);
    },

    async recordSettlement(userId: string, groupId: string, fromMemberName: string, toMemberName: string, amount: number) {
        // Check access
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
            with: { members: true },
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        const isMember = group.members.some(m => m.userId === userId);
        if (group.ownerId !== userId && !isMember) {
            throw new ForbiddenError('Not a member of this group');
        }

        // Find members by name
        const fromMember = group.members.find(m => m.name === fromMemberName);
        const toMember = group.members.find(m => m.name === toMemberName);

        if (!fromMember || !toMember) {
            throw new NotFoundError('Member');
        }

        // Record the settlement
        const [settlement] = await db.insert(settlements).values({
            groupId,
            fromMemberId: fromMember.id,
            toMemberId: toMember.id,
            amount: amount.toFixed(2),
        }).returning();

        return {
            id: settlement.id,
            groupId: settlement.groupId,
            from: fromMemberName,
            to: toMemberName,
            amount: `$${parseFloat(settlement.amount).toFixed(2)}`,
            createdAt: settlement.createdAt.toISOString(),
        };
    },

    async computeGroupBalances(userId: string, groupId: string) {
        // Check access
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
            with: { members: true },
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        const isMember = group.members.some(m => m.userId === userId);
        if (group.ownerId !== userId && !isMember) {
            throw new ForbiddenError('Not a member of this group');
        }

        // Get all group expenses with splits
        const groupExpenses = await db.query.expenses.findMany({
            where: eq(expenses.groupId, groupId),
            with: {
                split: {
                    with: {
                        items: true,
                    },
                },
            },
        });

        // Calculate balances per member
        const memberBalances = new Map<string, { name: string; paid: number; owes: number }>();

        // Initialize all members
        for (const member of group.members) {
            memberBalances.set(member.id, { name: member.name, paid: 0, owes: 0 });
        }

        let totalExpenses = 0;

        for (const expense of groupExpenses) {
            totalExpenses += Math.round(parseFloat(expense.amount) * 100);

            if (!expense.split) continue;

            // Find who paid
            const payerMembership = group.members.find(m => m.userId === expense.userId);
            if (payerMembership) {
                const balance = memberBalances.get(payerMembership.id);
                if (balance) {
                    balance.paid += Math.round(parseFloat(expense.amount) * 100);
                }
            }

            // Add what each member owes
            for (const item of expense.split.items) {
                const balance = memberBalances.get(item.memberId);
                if (balance) {
                    balance.owes += Math.round(parseFloat(item.amount) * 100);
                }
            }
        }

        // Get all recorded settlements for this group
        const recordedSettlements = await db.query.settlements.findMany({
            where: eq(settlements.groupId, groupId),
        });

        // Apply settlements to balances
        for (const settlement of recordedSettlements) {
            const fromBalance = memberBalances.get(settlement.fromMemberId);
            const toBalance = memberBalances.get(settlement.toMemberId);
            const settlementAmount = Math.round(parseFloat(settlement.amount) * 100);

            if (fromBalance) {
                fromBalance.paid += settlementAmount; // Person who paid the settlement gets credit
            }
            if (toBalance) {
                toBalance.owes += settlementAmount; // Person who received gets debited
            }
        }

        // Calculate net balances
        const balances = [];
        for (const [memberId, data] of memberBalances) {
            const netCents = data.paid - data.owes;
            const status = netCents > 0 ? 'owed' : netCents < 0 ? 'owes' : 'settled';
            const sign = netCents >= 0 ? '+' : '';

            balances.push({
                memberId,
                memberName: data.name,
                balance: `${sign}$${(netCents / 100).toFixed(2)}`,
                status,
            });
        }

        // Calculate simplified settlements (remaining debts)
        const pendingSettlements = calculateSimplifiedSettlements(balances);

        return {
            groupId,
            groupName: group.name,
            totalExpenses: `$${(totalExpenses / 100).toFixed(2)}`,
            balances,
            settlements: pendingSettlements,
        };
    },
};

function calculateSimplifiedSettlements(balances: { memberId: string; memberName: string; balance: string; status: string }[]) {
    const settlements: { from: string; to: string; amount: string }[] = [];

    // Convert to cents
    const people = balances.map(b => ({
        name: b.memberName,
        cents: Math.round(parseFloat(b.balance.replace(/[^-\d.]/g, '')) * 100),
    }));

    // Separate into creditors and debtors
    const creditors = people.filter(p => p.cents > 0).sort((a, b) => b.cents - a.cents);
    const debtors = people.filter(p => p.cents < 0).sort((a, b) => a.cents - b.cents);

    // Greedy algorithm to minimize transactions
    let i = 0, j = 0;
    while (i < creditors.length && j < debtors.length) {
        const creditor = creditors[i];
        const debtor = debtors[j];
        const amount = Math.min(creditor.cents, -debtor.cents);

        if (amount > 0) {
            settlements.push({
                from: debtor.name,
                to: creditor.name,
                amount: `$${(amount / 100).toFixed(2)}`,
            });
        }

        creditor.cents -= amount;
        debtor.cents += amount;

        if (creditor.cents === 0) i++;
        if (debtor.cents === 0) j++;
    }

    return settlements;
}
