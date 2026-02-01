// Shared types between frontend and backend

// ============================================
// Enums
// ============================================

export type UserTier = 'free' | 'paid';
export type FileType = 'image' | 'pdf';
export type BillStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type EntryType = 'photo' | 'manual';
export type SplitType = 'equal' | 'custom';

// ============================================
// Money Type (safe money operations)
// ============================================

export interface Money {
    cents: number;
    display: string;
}

// ============================================
// User Types
// ============================================

export interface User {
    id: string;
    email: string;
    name: string;
    tier: UserTier;
    monthlyUploads: number;
    createdAt: string;
}

export interface AuthResponse {
    user: User;
    token: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
    name: string;
}

export interface LoginRequest {
    email: string;
    password: string;
}

// ============================================
// Bill Types
// ============================================

export interface Bill {
    id: string;
    userId: string;
    filePath: string;
    fileType: FileType;
    status: BillStatus;
    createdAt: string;
}

export interface BillExtraction {
    id: string;
    billId: string;
    extractedTotal: string | null;
    extractedMerchant: string | null;
    extractedDate: string | null;
    lineItems: LineItem[] | null;
    confidenceScore: number | null;
    isManual: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface LineItem {
    description: string;
    amount: string;
    quantity?: number;
}

export interface BillWithExtraction extends Bill {
    extraction: BillExtraction | null;
}

export interface UploadBillResponse {
    id: string;
    status: BillStatus;
    message: string;
    estimatedTime: number;
}

export interface ExtractionCorrection {
    extractedTotal?: string;
    extractedMerchant?: string;
    extractedDate?: string;
}

// ============================================
// Expense Types
// ============================================

export interface Expense {
    id: string;
    userId: string;
    billId: string | null;
    amount: string;
    merchant: string;
    expenseDate: string;
    notes: string | null;
    entryType: EntryType;
    isShared: boolean;
    groupId: string | null;
    createdAt: string;
    updatedAt: string;
    bill?: {
        id: string;
        confidence: number | null;
    } | null;
}

export interface ManualExpenseRequest {
    amount: number;
    merchant: string;
    expenseDate: string;
    notes?: string;
    isShared: boolean;
    groupId?: string;
}

export interface TimelineFilters {
    month?: string;
    search?: string;
    minAmount?: number;
    maxAmount?: number;
    page?: number;
    pageSize?: number;
}

export interface PaginatedExpenses {
    expenses: Expense[];
    pagination: {
        page: number;
        pageSize: number;
        total: number;
    };
    summary: MonthlySummary;
}

export interface MonthlySummary {
    monthlyTotal: string;
    expenseCount: number;
}

// ============================================
// Group Types
// ============================================

export interface Group {
    id: string;
    ownerId: string;
    name: string;
    description: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface GroupMember {
    id: string;
    groupId: string;
    userId: string | null;
    name: string;
    email: string | null;
    joinedAt: string;
}

export interface GroupWithMembers extends Group {
    members: GroupMember[];
}

export interface CreateGroupRequest {
    name: string;
    description?: string;
    members?: AddMemberRequest[];
}

export interface AddMemberRequest {
    name: string;
    email?: string;
    userId?: string;
}

export interface GroupSummary extends Group {
    memberCount: number;
    balance: string;
    balanceStatus: 'owed' | 'owes' | 'settled';
}

export interface GroupBalances {
    groupId: string;
    groupName: string;
    totalExpenses: string;
    balances: MemberBalance[];
    settlements: Settlement[];
}

export interface MemberBalance {
    memberId: string;
    memberName: string;
    balance: string;
    status: 'owed' | 'owes' | 'settled';
}

export interface Settlement {
    from: string;
    to: string;
    amount: string;
}

// ============================================
// Split Types
// ============================================

export interface Split {
    id: string;
    expenseId: string;
    splitType: SplitType;
    isSettled: boolean;
    settledAt: string | null;
    createdAt: string;
}

export interface SplitItem {
    id: string;
    splitId: string;
    memberId: string;
    memberName?: string;
    amount: string;
    isPaid: boolean;
    paidAt: string | null;
}

export interface SplitWithItems extends Split {
    items: SplitItem[];
}

export interface CreateSplitRequest {
    splitType: SplitType;
    groupId: string;
    amounts?: {
        memberId: string;
        amount: number;
    }[];
}

// ============================================
// API Error Types
// ============================================

export interface ApiError {
    error: string;
    message: string;
    details?: Record<string, string[]>;
}

export interface UpgradeLimitError extends ApiError {
    error: 'UPLOAD_LIMIT_REACHED' | 'GROUP_LIMIT_REACHED';
    upgradeUrl: string;
}
