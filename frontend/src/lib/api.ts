const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

class ApiClient {
    private token: string | null = null;

    constructor() {
        // Load token from localStorage on init
        this.token = localStorage.getItem('snapsplit_token');
    }

    setToken(token: string | null) {
        this.token = token;
        if (token) {
            localStorage.setItem('snapsplit_token', token);
        } else {
            localStorage.removeItem('snapsplit_token');
        }
    }

    getToken() {
        return this.token;
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const headers: Record<string, string> = {
            ...(options.headers as Record<string, string>),
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        if (!(options.body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
        }

        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers,
        });

        if (response.status === 204) {
            return undefined as T;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new ApiError(data.error, data.message, response.status, data.details);
        }

        return data;
    }

    // Auth
    async register(email: string, password: string, name: string) {
        const data = await this.request<{ user: User; token: string }>('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ email, password, name }),
        });
        this.setToken(data.token);
        return data;
    }

    async login(email: string, password: string) {
        const data = await this.request<{ user: User; token: string }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        this.setToken(data.token);
        return data;
    }

    async getCurrentUser() {
        return this.request<{ user: User }>('/auth/me');
    }

    logout() {
        this.setToken(null);
    }

    // Bills
    async uploadBill(file: File, idempotencyKey: string) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('idempotencyKey', idempotencyKey);

        return this.request<{ id: string; status: string; message: string; estimatedTime: number }>(
            '/bills/upload',
            {
                method: 'POST',
                body: formData,
            }
        );
    }

    async getBill(id: string) {
        return this.request<Bill>(`/bills/${id}`);
    }

    async getBillStatus(id: string) {
        return this.request<{ id: string; status: string }>(`/bills/${id}/status`);
    }

    async correctExtraction(billId: string, corrections: Partial<Extraction>) {
        return this.request<Extraction>(`/bills/${billId}/extraction`, {
            method: 'PUT',
            body: JSON.stringify(corrections),
        });
    }

    // Expenses
    async getExpenses(filters?: ExpenseFilters) {
        const params = new URLSearchParams();
        if (filters?.month) params.set('month', filters.month);
        if (filters?.search) params.set('search', filters.search);
        if (filters?.minAmount) params.set('minAmount', String(filters.minAmount));
        if (filters?.maxAmount) params.set('maxAmount', String(filters.maxAmount));
        if (filters?.page) params.set('page', String(filters.page));

        const query = params.toString();
        return this.request<PaginatedExpenses>(`/expenses${query ? `?${query}` : ''}`);
    }

    async createManualExpense(data: ManualExpenseData) {
        return this.request<Expense>('/expenses/manual', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async createFromExtraction(extractionId: string, isShared: boolean, groupId?: string) {
        return this.request<Expense>('/expenses/from-extraction', {
            method: 'POST',
            body: JSON.stringify({ extractionId, isShared, groupId }),
        });
    }

    async deleteExpense(id: string) {
        return this.request<void>(`/expenses/${id}`, { method: 'DELETE' });
    }

    // Groups
    async getGroups() {
        return this.request<{ groups: GroupSummary[] }>('/groups');
    }

    async getGroup(id: string) {
        return this.request<GroupWithMembers>(`/groups/${id}`);
    }

    async createGroup(data: CreateGroupData) {
        return this.request<GroupWithMembers>('/groups', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async addMember(groupId: string, member: { name: string; email?: string }) {
        return this.request<GroupMember>(`/groups/${groupId}/members`, {
            method: 'POST',
            body: JSON.stringify(member),
        });
    }

    async getGroupBalances(groupId: string) {
        return this.request<GroupBalances>(`/groups/${groupId}/balances`);
    }

    async recordSettlement(groupId: string, data: { from: string; to: string; amount: number }) {
        return this.request<{ id: string; from: string; to: string; amount: string }>(`/groups/${groupId}/settle`, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    // Splits
    async createSplit(expenseId: string, config: CreateSplitConfig) {
        return this.request<Split>(`/splits/expense/${expenseId}`, {
            method: 'POST',
            body: JSON.stringify(config),
        });
    }

    async settleSplit(splitId: string) {
        return this.request<Split>(`/splits/${splitId}/settle`, {
            method: 'POST',
        });
    }

    // Profile
    async updateProfile(name: string) {
        const data = await this.request<{ user: User }>('/auth/profile', {
            method: 'PUT',
            body: JSON.stringify({ name }),
        });
        return data;
    }

    async changePassword(currentPassword: string, newPassword: string) {
        return this.request<{ message: string }>('/auth/password', {
            method: 'PUT',
            body: JSON.stringify({ currentPassword, newPassword }),
        });
    }

    // Expenses - single
    async getExpense(id: string) {
        return this.request<Expense>(`/expenses/${id}`);
    }

    // Splits - get by expense
    async getSplitByExpense(expenseId: string) {
        return this.request<Split | null>(`/splits/expense/${expenseId}`);
    }
}

export const api = new ApiClient();

// Error class
export class ApiError extends Error {
    code: string;
    status: number;
    details?: Record<string, string[]>;

    constructor(
        code: string,
        message: string,
        status: number,
        details?: Record<string, string[]>
    ) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

// Types
export interface User {
    id: string;
    email: string;
    name: string;
    friendCode: string;
    tier: 'free' | 'paid';
    monthlyUploads: number;
    createdAt: string;
}

export interface Bill {
    id: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    filePath: string;
    fileType: 'image' | 'pdf';
    extraction?: Extraction;
}

export interface Extraction {
    id: string;
    extractedTotal: string | null;
    extractedMerchant: string | null;
    extractedDate: string | null;
    confidenceScore: number | null;
    isManual: boolean;
}

export interface Expense {
    id: string;
    amount: string;
    merchant: string;
    expenseDate: string;
    notes?: string;
    entryType: 'photo' | 'manual';
    isShared: boolean;
    groupId?: string;
    bill?: { id: string; confidence: number | null };
    createdAt: string;
}

export interface ExpenseFilters {
    month?: string;
    search?: string;
    minAmount?: number;
    maxAmount?: number;
    page?: number;
}

export interface PaginatedExpenses {
    expenses: Expense[];
    pagination: { page: number; pageSize: number; total: number };
    summary: { monthlyTotal: string; expenseCount: number };
}

export interface ManualExpenseData {
    amount: number;
    merchant: string;
    expenseDate: string;
    notes?: string;
    isShared: boolean;
    groupId?: string;
}

export interface GroupSummary {
    id: string;
    name: string;
    memberCount: number;
    balance: string;
    balanceStatus: 'owed' | 'owes' | 'settled';
}

export interface GroupMember {
    id: string;
    name: string;
    email?: string;
    userId?: string;
}

export interface GroupWithMembers {
    id: string;
    name: string;
    description?: string;
    members: GroupMember[];
}

export interface CreateGroupData {
    name: string;
    description?: string;
    members?: { name: string; email?: string }[];
}

export interface GroupBalances {
    groupId: string;
    groupName: string;
    totalExpenses: string;
    balances: { memberId: string; memberName: string; balance: string; status: string }[];
    settlements: { from: string; to: string; amount: string }[];
}

export interface Split {
    id: string;
    splitType: 'equal' | 'custom';
    isSettled: boolean;
    items: { memberId: string; memberName: string; amount: string; isPaid: boolean }[];
}

export interface CreateSplitConfig {
    splitType: 'equal' | 'custom';
    groupId: string;
    amounts?: { memberId: string; amount: number }[];
}
