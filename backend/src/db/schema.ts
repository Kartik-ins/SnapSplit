import { pgTable, uuid, varchar, timestamp, decimal, boolean, date, json, pgEnum, text } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ============================================
// Enums
// ============================================

export const userTierEnum = pgEnum('user_tier', ['free', 'paid']);
export const fileTypeEnum = pgEnum('file_type', ['image', 'pdf']);
export const billStatusEnum = pgEnum('bill_status', ['pending', 'processing', 'completed', 'failed']);
export const entryTypeEnum = pgEnum('entry_type', ['photo', 'manual']);
export const splitTypeEnum = pgEnum('split_type', ['equal', 'custom']);

// ============================================
// Tables
// ============================================

export const users = pgTable('users', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    friendCode: varchar('friend_code', { length: 10 }).notNull().unique(),
    tier: userTierEnum('tier').notNull().default('free'),
    monthlyUploads: decimal('monthly_uploads', { precision: 10, scale: 0 }).notNull().default('0'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const bills = pgTable('bills', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    filePath: varchar('file_path', { length: 500 }).notNull(),
    fileType: fileTypeEnum('file_type').notNull(),
    status: billStatusEnum('status').notNull().default('pending'),
    idempotencyKey: varchar('idempotency_key', { length: 64 }).notNull().unique(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const billExtractions = pgTable('bill_extractions', {
    id: uuid('id').primaryKey().defaultRandom(),
    billId: uuid('bill_id').notNull().references(() => bills.id, { onDelete: 'cascade' }).unique(),
    extractedTotal: decimal('extracted_total', { precision: 12, scale: 2 }),
    extractedMerchant: varchar('extracted_merchant', { length: 255 }),
    extractedDate: date('extracted_date'),
    lineItems: json('line_items'),
    confidenceScore: decimal('confidence_score', { precision: 3, scale: 2 }),
    isManual: boolean('is_manual').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const groups = pgTable('groups', {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    description: varchar('description', { length: 500 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const groupMembers = pgTable('group_members', {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }),
    joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

export const expenses = pgTable('expenses', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    billId: uuid('bill_id').references(() => bills.id, { onDelete: 'set null' }),
    amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
    merchant: varchar('merchant', { length: 255 }).notNull(),
    expenseDate: date('expense_date').notNull(),
    notes: text('notes'),
    entryType: entryTypeEnum('entry_type').notNull(),
    isShared: boolean('is_shared').notNull().default(false),
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const splits = pgTable('splits', {
    id: uuid('id').primaryKey().defaultRandom(),
    expenseId: uuid('expense_id').notNull().references(() => expenses.id, { onDelete: 'cascade' }),
    splitType: splitTypeEnum('split_type').notNull(),
    isSettled: boolean('is_settled').notNull().default(false),
    settledAt: timestamp('settled_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const splitItems = pgTable('split_items', {
    id: uuid('id').primaryKey().defaultRandom(),
    splitId: uuid('split_id').notNull().references(() => splits.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
    amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
    isPaid: boolean('is_paid').notNull().default(false),
    paidAt: timestamp('paid_at'),
});

export const settlements = pgTable('settlements', {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
    fromMemberId: uuid('from_member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
    toMemberId: uuid('to_member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
    amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ============================================
// Relations
// ============================================

export const usersRelations = relations(users, ({ many }) => ({
    bills: many(bills),
    expenses: many(expenses),
    ownedGroups: many(groups),
    groupMemberships: many(groupMembers),
}));

export const billsRelations = relations(bills, ({ one, many }) => ({
    user: one(users, { fields: [bills.userId], references: [users.id] }),
    extraction: one(billExtractions, { fields: [bills.id], references: [billExtractions.billId] }),
    expenses: many(expenses),
}));

export const billExtractionsRelations = relations(billExtractions, ({ one }) => ({
    bill: one(bills, { fields: [billExtractions.billId], references: [bills.id] }),
}));

export const groupsRelations = relations(groups, ({ one, many }) => ({
    owner: one(users, { fields: [groups.ownerId], references: [users.id] }),
    members: many(groupMembers),
    expenses: many(expenses),
    settlements: many(settlements),
}));

export const groupMembersRelations = relations(groupMembers, ({ one, many }) => ({
    group: one(groups, { fields: [groupMembers.groupId], references: [groups.id] }),
    user: one(users, { fields: [groupMembers.userId], references: [users.id] }),
    splitItems: many(splitItems),
}));

export const expensesRelations = relations(expenses, ({ one, many }) => ({
    user: one(users, { fields: [expenses.userId], references: [users.id] }),
    bill: one(bills, { fields: [expenses.billId], references: [bills.id] }),
    group: one(groups, { fields: [expenses.groupId], references: [groups.id] }),
    split: one(splits),
}));

export const splitsRelations = relations(splits, ({ one, many }) => ({
    expense: one(expenses, { fields: [splits.expenseId], references: [expenses.id] }),
    items: many(splitItems),
}));

export const splitItemsRelations = relations(splitItems, ({ one }) => ({
    split: one(splits, { fields: [splitItems.splitId], references: [splits.id] }),
    member: one(groupMembers, { fields: [splitItems.memberId], references: [groupMembers.id] }),
}));

export const settlementsRelations = relations(settlements, ({ one }) => ({
    group: one(groups, { fields: [settlements.groupId], references: [groups.id] }),
    fromMember: one(groupMembers, { fields: [settlements.fromMemberId], references: [groupMembers.id] }),
    toMember: one(groupMembers, { fields: [settlements.toMemberId], references: [groupMembers.id] }),
}));

// ============================================
// Type Exports
// ============================================

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Bill = typeof bills.$inferSelect;
export type NewBill = typeof bills.$inferInsert;

export type BillExtraction = typeof billExtractions.$inferSelect;
export type NewBillExtraction = typeof billExtractions.$inferInsert;

export type Group = typeof groups.$inferSelect;
export type NewGroup = typeof groups.$inferInsert;

export type GroupMember = typeof groupMembers.$inferSelect;
export type NewGroupMember = typeof groupMembers.$inferInsert;

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;

export type Split = typeof splits.$inferSelect;
export type NewSplit = typeof splits.$inferInsert;

export type SplitItem = typeof splitItems.$inferSelect;
export type NewSplitItem = typeof splitItems.$inferInsert;
export type Settlement = typeof settlements.$inferSelect;
export type NewSettlement = typeof settlements.$inferInsert;