import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ArrowLeft, Users, Check, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api.ts';

type SplitType = 'equal' | 'custom';

interface MemberAmount {
    memberId: string;
    name: string;
    amount: string;
}

export function SplitExpense() {
    const { expenseId } = useParams<{ expenseId: string }>();
    const navigate = useNavigate();

    const [splitType, setSplitType] = useState<SplitType>('equal');
    const [memberAmounts, setMemberAmounts] = useState<MemberAmount[]>([]);
    const [selectedGroupId, setSelectedGroupId] = useState<string>('');

    // Fetch expense
    const { data: expense, isLoading: expenseLoading } = useQuery({
        queryKey: ['expense', expenseId],
        queryFn: () => api.getExpense(expenseId!),
        enabled: !!expenseId,
    });

    // Fetch groups
    const { data: groupsData, isLoading: groupsLoading } = useQuery({
        queryKey: ['groups'],
        queryFn: () => api.getGroups(),
    });

    // Fetch selected group details
    const { data: selectedGroup } = useQuery({
        queryKey: ['group', selectedGroupId],
        queryFn: () => api.getGroup(selectedGroupId),
        enabled: !!selectedGroupId,
    });

    // Set initial group if expense already has one
    useEffect(() => {
        if (expense?.groupId && !selectedGroupId) {
            setSelectedGroupId(expense.groupId);
        }
    }, [expense, selectedGroupId]);

    // Update member amounts when group or split type changes
    useEffect(() => {
        if (!selectedGroup || !expense) return;

        const expenseAmount = parseFloat(expense.amount);
        const members = selectedGroup.members;

        if (splitType === 'equal') {
            const equalAmount = (expenseAmount / members.length).toFixed(2);
            setMemberAmounts(
                members.map((m) => ({
                    memberId: m.id,
                    name: m.name,
                    amount: equalAmount,
                }))
            );
        } else {
            // Keep existing amounts or initialize
            setMemberAmounts((prev) => {
                if (prev.length === members.length) return prev;
                return members.map((m) => ({
                    memberId: m.id,
                    name: m.name,
                    amount: '0.00',
                }));
            });
        }
    }, [selectedGroup, splitType, expense]);

    // Create split mutation
    const createSplitMutation = useMutation({
        mutationFn: async () => {
            if (!expenseId || !selectedGroupId) throw new Error('Missing data');

            const config: { splitType: SplitType; groupId: string; amounts?: { memberId: string; amount: number }[] } = {
                splitType,
                groupId: selectedGroupId,
            };

            if (splitType === 'custom') {
                config.amounts = memberAmounts.map((ma) => ({
                    memberId: ma.memberId,
                    amount: parseFloat(ma.amount),
                }));
            }

            return api.createSplit(expenseId, config);
        },
        onSuccess: () => {
            navigate(`/groups/${selectedGroupId}`);
        },
    });

    // Calculate totals for validation
    const expenseTotal = expense ? parseFloat(expense.amount) : 0;
    const splitTotal = memberAmounts.reduce((sum, ma) => sum + parseFloat(ma.amount || '0'), 0);
    const isValidTotal = Math.abs(expenseTotal - splitTotal) < 0.01;

    const handleAmountChange = (memberId: string, value: string) => {
        setMemberAmounts((prev) =>
            prev.map((ma) =>
                ma.memberId === memberId ? { ...ma, amount: value } : ma
            )
        );
    };

    const distributeRemaining = () => {
        const remaining = expenseTotal - splitTotal;
        if (remaining <= 0 || memberAmounts.length === 0) return;

        const perMember = remaining / memberAmounts.length;
        setMemberAmounts((prev) =>
            prev.map((ma) => ({
                ...ma,
                amount: (parseFloat(ma.amount || '0') + perMember).toFixed(2),
            }))
        );
    };

    if (expenseLoading || groupsLoading) {
        return (
            <div className="animate-fade-in">
                <div className="h-8 w-48 skeleton rounded mb-4"></div>
                <div className="h-4 w-32 skeleton rounded mb-8"></div>
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-16 skeleton rounded-xl"></div>
                    ))}
                </div>
            </div>
        );
    }

    if (!expense) {
        return (
            <div className="empty-state">
                <h3 className="font-semibold text-lg mb-2">Expense not found</h3>
                <button onClick={() => navigate('/timeline')} className="btn-primary">
                    Back to Timeline
                </button>
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-neutral-500 hover:text-neutral-700"
                >
                    <ArrowLeft className="w-5 h-5" />
                    Back
                </button>
            </div>

            {/* Expense Summary */}
            <div className="card p-6 mb-6">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-neutral-500">Splitting expense</span>
                    <span className="text-2xl font-bold">${parseFloat(expense.amount).toFixed(2)}</span>
                </div>
                <p className="font-medium">{expense.merchant}</p>
                <p className="text-sm text-neutral-500">{expense.expenseDate}</p>
            </div>

            {/* Group Selection */}
            {!expense.groupId && (
                <div className="mb-6">
                    <label className="label">Select Group</label>
                    <select
                        value={selectedGroupId}
                        onChange={(e) => setSelectedGroupId(e.target.value)}
                        className="input"
                    >
                        <option value="">Choose a group...</option>
                        {groupsData?.groups.map((group) => (
                            <option key={group.id} value={group.id}>
                                {group.name} ({group.memberCount} members)
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {selectedGroupId && selectedGroup && (
                <>
                    {/* Split Type Toggle */}
                    <div className="mb-6">
                        <label className="label mb-3">Split Type</label>
                        <div className="toggle-group w-full">
                            <button
                                type="button"
                                onClick={() => setSplitType('equal')}
                                className={`flex-1 ${splitType === 'equal' ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                <Users className="w-4 h-4 inline mr-2" />
                                Equal
                            </button>
                            <button
                                type="button"
                                onClick={() => setSplitType('custom')}
                                className={`flex-1 ${splitType === 'custom' ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                ✏️ Custom
                            </button>
                        </div>
                    </div>

                    {/* Member Amounts */}
                    <div className="mb-6">
                        <div className="flex items-center justify-between mb-4">
                            <label className="label mb-0">Split Breakdown</label>
                            {splitType === 'custom' && !isValidTotal && (
                                <button
                                    onClick={distributeRemaining}
                                    className="text-sm text-secondary-600 hover:text-secondary-700"
                                >
                                    Distribute remaining
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            {memberAmounts.map((ma) => (
                                <div key={ma.memberId} className="card p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                                                <span className="text-primary-600 font-semibold">
                                                    {ma.name.charAt(0).toUpperCase()}
                                                </span>
                                            </div>
                                            <span className="font-medium">{ma.name}</span>
                                        </div>
                                        {splitType === 'equal' ? (
                                            <span className="font-semibold">${ma.amount}</span>
                                        ) : (
                                            <div className="relative w-28">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">$</span>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    value={ma.amount}
                                                    onChange={(e) => handleAmountChange(ma.memberId, e.target.value)}
                                                    className="input pl-7 py-2 text-right"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Validation Message */}
                    {splitType === 'custom' && (
                        <div className={`p-4 rounded-xl mb-6 ${isValidTotal ? 'bg-secondary-50 text-secondary-700' : 'bg-amber-50 text-amber-700'}`}>
                            <div className="flex items-center gap-2">
                                {isValidTotal ? (
                                    <>
                                        <Check className="w-5 h-5" />
                                        <span>Split amounts match total</span>
                                    </>
                                ) : (
                                    <>
                                        <AlertCircle className="w-5 h-5" />
                                        <span>
                                            Difference: ${Math.abs(expenseTotal - splitTotal).toFixed(2)}
                                            {splitTotal < expenseTotal ? ' remaining' : ' over'}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Confirm Button */}
                    <button
                        onClick={() => createSplitMutation.mutate()}
                        disabled={!isValidTotal || createSplitMutation.isPending}
                        className="w-full btn-coral"
                    >
                        {createSplitMutation.isPending ? (
                            'Creating Split...'
                        ) : (
                            <>
                                <Check className="w-5 h-5 mr-2" />
                                Confirm Split
                            </>
                        )}
                    </button>

                    {createSplitMutation.isError && (
                        <p className="text-red-500 text-sm mt-3 text-center">
                            Failed to create split. Please try again.
                        </p>
                    )}
                </>
            )}
        </div>
    );
}
