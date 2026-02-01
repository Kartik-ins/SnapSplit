import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type Expense } from '../../lib/api.ts';
import { Search, ChevronDown, Receipt, Pencil } from 'lucide-react';

export function Timeline() {
    // Month state - will be used when month picker is implemented
    const month = (() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    })();
    const [search, setSearch] = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['expenses', month, search],
        queryFn: () => api.getExpenses({ month, search: search || undefined }),
    });

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        if (date.toDateString() === today.toDateString()) return 'Today';
        if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    // Group expenses by date
    const groupedExpenses = data?.expenses.reduce((groups, expense) => {
        const date = formatDate(expense.expenseDate);
        if (!groups[date]) groups[date] = [];
        groups[date].push(expense);
        return groups;
    }, {} as Record<string, Expense[]>) || {};

    const monthDisplay = new Date(month + '-01').toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
    });

    return (
        <div className="animate-fade-in">
            {/* Month selector & summary */}
            <div className="mb-6">
                <button className="flex items-center gap-2 text-lg font-semibold mb-2 hover:text-neutral-600 transition-colors">
                    {monthDisplay}
                    <ChevronDown className="w-5 h-5" />
                </button>

                {data?.summary && (
                    <div className="flex items-baseline gap-2">
                        <span className="amount-lg text-neutral-900">{data.summary.monthlyTotal}</span>
                        <span className="text-neutral-500">
                            • {data.summary.expenseCount} expense{data.summary.expenseCount !== 1 ? 's' : ''}
                        </span>
                    </div>
                )}
            </div>

            {/* Search */}
            <div className="relative mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search expenses..."
                    className="input pl-12"
                />
            </div>

            {/* Loading state */}
            {isLoading && (
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="card animate-pulse">
                            <div className="flex justify-between">
                                <div className="space-y-2">
                                    <div className="h-4 w-32 skeleton rounded"></div>
                                    <div className="h-3 w-24 skeleton rounded"></div>
                                </div>
                                <div className="h-6 w-16 skeleton rounded"></div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Empty state */}
            {!isLoading && Object.keys(groupedExpenses).length === 0 && (
                <div className="empty-state">
                    <div className="p-4 bg-neutral-100 rounded-full mb-4">
                        <Receipt className="w-8 h-8 text-neutral-400" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2">No expenses yet</h3>
                    <p className="text-neutral-500 text-sm">
                        Upload a bill or add an expense manually
                    </p>
                </div>
            )}

            {/* Expense list */}
            {!isLoading && Object.entries(groupedExpenses).map(([date, expenses]) => (
                <div key={date} className="mb-6 animate-slide-up">
                    <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">
                        {date}
                    </h3>
                    <div className="space-y-3">
                        {expenses.map((expense) => (
                            <ExpenseCard key={expense.id} expense={expense} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

function ExpenseCard({ expense }: { expense: Expense }) {
    const getIcon = (merchant: string) => {
        const lower = merchant.toLowerCase();
        if (lower.includes('coffee') || lower.includes('cafe')) return '☕';
        if (lower.includes('grocery') || lower.includes('market')) return '🛒';
        if (lower.includes('gas') || lower.includes('fuel')) return '⛽';
        if (lower.includes('restaurant') || lower.includes('food')) return '🍽️';
        return '📄';
    };

    return (
        <div className="card hover:shadow-soft cursor-pointer transition-all group">
            <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                    <span className="text-xl">{getIcon(expense.merchant)}</span>
                    <div>
                        <h4 className="font-medium text-neutral-900">{expense.merchant}</h4>
                        <div className="flex items-center gap-2 text-sm text-neutral-500">
                            {expense.entryType === 'photo' ? (
                                <span className="flex items-center gap-1">
                                    Photo
                                    {expense.bill?.confidence && (
                                        <span className="text-xs">• {Math.round(expense.bill.confidence * 100)}%</span>
                                    )}
                                </span>
                            ) : (
                                <span className="flex items-center gap-1">
                                    <Pencil className="w-3 h-3" />
                                    Manual
                                </span>
                            )}
                            {expense.isShared && (
                                <span className="badge-teal">Shared</span>
                            )}
                        </div>
                    </div>
                </div>
                <span className="amount text-lg group-hover:text-primary-500 transition-colors">
                    ${parseFloat(expense.amount).toFixed(2)}
                </span>
            </div>
        </div>
    );
}
