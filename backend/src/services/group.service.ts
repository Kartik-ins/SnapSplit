import { db } from '../db/index.js';
import { groups, groupMembers, expenses, users } from '../db/schema.js';
import { eq, and, or, sql } from 'drizzle-orm';
import { NotFoundError, ForbiddenError, GroupLimitError } from '../utils/errors.js';

const FREE_TIER_GROUP_LIMIT = 2;

interface CreateGroupData {
    name: string;
    description?: string;
    members?: { name: string; email?: string; userId?: string }[];
}

interface AddMemberData {
    name: string;
    email?: string;
    userId?: string;
}

export const groupService = {
    async getGroupsForUser(userId: string) {
        // Get groups where user is owner or member
        const ownedGroups = await db.query.groups.findMany({
            where: eq(groups.ownerId, userId),
            with: {
                members: true,
            },
        });

        const memberGroups = await db.query.groupMembers.findMany({
            where: eq(groupMembers.userId, userId),
            with: {
                group: {
                    with: {
                        members: true,
                    },
                },
            },
        });

        // Combine and dedupe
        const allGroups = new Map();

        for (const group of ownedGroups) {
            allGroups.set(group.id, group);
        }

        for (const membership of memberGroups) {
            if (membership.group && !allGroups.has(membership.group.id)) {
                allGroups.set(membership.group.id, membership.group);
            }
        }

        // Format with summary data
        const result = [];
        for (const group of allGroups.values()) {
            // Get balance for this user in this group
            const balance = await getGroupBalanceForUser(group.id, userId);

            result.push({
                id: group.id,
                name: group.name,
                description: group.description,
                ownerId: group.ownerId,
                memberCount: group.members?.length || 0,
                balance: balance.display,
                balanceStatus: balance.cents > 0 ? 'owed' : balance.cents < 0 ? 'owes' : 'settled',
                createdAt: group.createdAt.toISOString(),
                updatedAt: group.updatedAt.toISOString(),
            });
        }

        return result;
    },

    async createGroup(userId: string, data: CreateGroupData) {
        // Check group limit for free users
        const user = await db.query.users.findFirst({
            where: eq(users.id, userId),
        });

        const existingGroups = await db.query.groups.findMany({
            where: eq(groups.ownerId, userId),
        });

        if (user?.tier === 'free' && existingGroups.length >= FREE_TIER_GROUP_LIMIT) {
            throw new GroupLimitError();
        }

        // Create group
        const [newGroup] = await db.insert(groups).values({
            ownerId: userId,
            name: data.name,
            description: data.description,
        }).returning();

        // Add owner as first member
        const ownerUser = await db.query.users.findFirst({
            where: eq(users.id, userId),
        });

        await db.insert(groupMembers).values({
            groupId: newGroup.id,
            userId: userId,
            name: ownerUser?.name || 'Owner',
            email: ownerUser?.email,
        });

        // Add additional members
        if (data.members && data.members.length > 0) {
            await db.insert(groupMembers).values(
                data.members.map(m => ({
                    groupId: newGroup.id,
                    name: m.name,
                    email: m.email,
                    userId: m.userId,
                }))
            );
        }

        return this.getGroup(userId, newGroup.id);
    },

    async getGroup(userId: string, groupId: string) {
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
            with: {
                members: true,
            },
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        // Check access - user must be owner or member
        const isMember = group.members.some(m => m.userId === userId);
        if (group.ownerId !== userId && !isMember) {
            throw new ForbiddenError('Not a member of this group');
        }

        return {
            id: group.id,
            name: group.name,
            description: group.description,
            ownerId: group.ownerId,
            members: group.members.map(m => ({
                id: m.id,
                name: m.name,
                email: m.email,
                userId: m.userId,
                joinedAt: m.joinedAt.toISOString(),
            })),
            createdAt: group.createdAt.toISOString(),
            updatedAt: group.updatedAt.toISOString(),
        };
    },

    async updateGroup(userId: string, groupId: string, data: { name?: string; description?: string }) {
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        if (group.ownerId !== userId) {
            throw new ForbiddenError('Only the owner can update the group');
        }

        const [updated] = await db.update(groups)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(groups.id, groupId))
            .returning();

        return this.getGroup(userId, updated.id);
    },

    async deleteGroup(userId: string, groupId: string) {
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        if (group.ownerId !== userId) {
            throw new ForbiddenError('Only the owner can delete the group');
        }

        await db.delete(groups).where(eq(groups.id, groupId));
    },

    async addMember(userId: string, groupId: string, memberData: AddMemberData) {
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
            with: { members: true },
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        // Check if user has access to add members
        const isMember = group.members.some(m => m.userId === userId);
        if (group.ownerId !== userId && !isMember) {
            throw new ForbiddenError('Not a member of this group');
        }

        const [newMember] = await db.insert(groupMembers).values({
            groupId,
            name: memberData.name,
            email: memberData.email,
            userId: memberData.userId,
        }).returning();

        return {
            id: newMember.id,
            name: newMember.name,
            email: newMember.email,
            userId: newMember.userId,
            joinedAt: newMember.joinedAt.toISOString(),
        };
    },

    async removeMember(userId: string, groupId: string, memberId: string) {
        const group = await db.query.groups.findFirst({
            where: eq(groups.id, groupId),
        });

        if (!group) {
            throw new NotFoundError('Group');
        }

        if (group.ownerId !== userId) {
            throw new ForbiddenError('Only the owner can remove members');
        }

        // Cannot remove owner
        const member = await db.query.groupMembers.findFirst({
            where: eq(groupMembers.id, memberId),
        });

        if (member?.userId === userId) {
            throw new ForbiddenError('Cannot remove yourself from the group');
        }

        await db.delete(groupMembers).where(eq(groupMembers.id, memberId));
    },
};

async function getGroupBalanceForUser(groupId: string, userId: string): Promise<{ cents: number; display: string }> {
    // Get all expenses for this group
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

    // Get user's member ID in this group
    const userMembership = await db.query.groupMembers.findFirst({
        where: and(
            eq(groupMembers.groupId, groupId),
            eq(groupMembers.userId, userId)
        ),
    });

    if (!userMembership) {
        return { cents: 0, display: '$0.00' };
    }

    let balanceCents = 0;

    for (const expense of groupExpenses) {
        if (!expense.split) continue;

        // User paid for this expense
        if (expense.userId === userId) {
            balanceCents += Math.round(parseFloat(expense.amount) * 100);
        }

        // User's share in this split
        const userShare = expense.split.items.find(item => item.memberId === userMembership.id);
        if (userShare) {
            balanceCents -= Math.round(parseFloat(userShare.amount) * 100);
        }
    }

    const sign = balanceCents >= 0 ? '+' : '-';
    const absAmount = Math.abs(balanceCents) / 100;

    return {
        cents: balanceCents,
        display: `${sign}$${absAmount.toFixed(2)}`,
    };
}
