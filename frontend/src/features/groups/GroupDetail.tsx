import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Settings, Plus, Check, UserPlus } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useState } from 'react';

export function GroupDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [showAddMember, setShowAddMember] = useState(false);

    const { data: group, isLoading: groupLoading } = useQuery({
        queryKey: ['group', id],
        queryFn: () => api.getGroup(id!),
        enabled: !!id,
    });

    const { data: balances, isLoading: balancesLoading } = useQuery({
        queryKey: ['group-balances', id],
        queryFn: () => api.getGroupBalances(id!),
        enabled: !!id,
    });

    if (groupLoading || balancesLoading) {
        return (
            <div className="animate-fade-in">
                <div className="h-8 w-48 skeleton rounded mb-4"></div>
                <div className="h-4 w-32 skeleton rounded mb-8"></div>
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-20 skeleton rounded-xl"></div>
                    ))}
                </div>
            </div>
        );
    }

    if (!group || !balances) {
        return (
            <div className="empty-state">
                <h3 className="font-semibold text-lg mb-2">Group not found</h3>
                <button onClick={() => navigate('/groups')} className="btn-primary">
                    Back to Groups
                </button>
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <button
                    onClick={() => navigate('/groups')}
                    className="flex items-center gap-2 text-neutral-500 hover:text-neutral-700"
                >
                    <ArrowLeft className="w-5 h-5" />
                    Groups
                </button>
                <button className="p-2 rounded-full hover:bg-neutral-100">
                    <Settings className="w-5 h-5 text-neutral-600" />
                </button>
            </div>

            {/* Group info */}
            <div className="mb-8">
                <h1 className="font-display text-2xl font-bold mb-1">{group.name}</h1>
                <p className="text-neutral-500">
                    {group.members.length} member{group.members.length !== 1 ? 's' : ''} • {balances.totalExpenses} total
                </p>
            </div>

            {/* Balances */}
            <section className="mb-8">
                <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">
                    Balances
                </h2>
                <div className="space-y-3">
                    {balances.balances.map((balance) => (
                        <div key={balance.memberId} className="card p-4">
                            <div className="flex items-center justify-between">
                                <span className="font-medium">{balance.memberName}</span>
                                <span className={`amount ${balance.status === 'owed' ? 'amount-positive' :
                                    balance.status === 'owes' ? 'amount-negative' :
                                        'text-neutral-500'
                                    }`}>
                                    {balance.balance}
                                </span>
                            </div>
                            <div className="mt-2 h-2 bg-neutral-100 rounded-full overflow-hidden">
                                <div
                                    className={`h-full ${balance.status === 'owed' ? 'bg-secondary-400' :
                                        balance.status === 'owes' ? 'bg-primary-400' :
                                            'bg-neutral-200'
                                        }`}
                                    style={{ width: `${Math.min(Math.abs(parseFloat(balance.balance.replace(/[^-\d.]/g, '')) / parseFloat(balances.totalExpenses.replace(/[^-\d.]/g, '')) * 100), 100)}%` }}
                                ></div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Simplify Debts */}
            {balances.settlements.length > 0 && (
                <section className="mb-8">
                    <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">
                        Simplify Debts
                    </h2>
                    <div className="space-y-3">
                        {balances.settlements.map((settlement, i) => (
                            <SettlementCard key={i} groupId={id!} settlement={settlement} />
                        ))}
                    </div>
                </section>
            )}

            {/* Members */}
            <section className="mb-8">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                        Members
                    </h2>
                    <button
                        onClick={() => setShowAddMember(true)}
                        className="text-secondary-600 text-sm font-medium hover:text-secondary-700"
                    >
                        <UserPlus className="w-4 h-4 inline mr-1" />
                        Add
                    </button>
                </div>
                <div className="flex flex-wrap gap-2">
                    {group.members.map((member) => (
                        <span key={member.id} className="badge-neutral">
                            {member.name}
                        </span>
                    ))}
                </div>
            </section>

            {/* Add expense button */}
            <button
                onClick={() => navigate('/upload')}
                className="w-full btn-coral"
            >
                <Plus className="w-5 h-5 mr-2" />
                Add Shared Expense
            </button>

            {/* Add member modal */}
            {showAddMember && (
                <AddMemberModal
                    groupId={id!}
                    onClose={() => {
                        setShowAddMember(false);
                        queryClient.invalidateQueries({ queryKey: ['group', id] });
                    }}
                />
            )}
        </div>
    );
}

function SettlementCard({ groupId, settlement }: { groupId: string; settlement: { from: string; to: string; amount: string } }) {
    const queryClient = useQueryClient();
    const [isSettling, setIsSettling] = useState(false);

    const settleMutation = useMutation({
        mutationFn: () => {
            const amount = parseFloat(settlement.amount.replace(/[^-\d.]/g, ''));
            return api.recordSettlement(groupId, {
                from: settlement.from,
                to: settlement.to,
                amount,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
        },
    });

    const handleSettle = () => {
        setIsSettling(true);
        settleMutation.mutate();
    };

    const isSettled = settleMutation.isSuccess;

    return (
        <div className={`card p-4 transition-all ${isSettled ? 'opacity-50' : ''}`}>
            <div className="flex items-center justify-between">
                <div>
                    <span className="font-medium">{settlement.from}</span>
                    <span className="text-neutral-400 mx-2">→</span>
                    <span className="font-medium">{settlement.to}</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="amount">{settlement.amount}</span>
                    <button
                        onClick={handleSettle}
                        disabled={isSettled || settleMutation.isPending}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${isSettled
                            ? 'bg-secondary-100 text-secondary-700'
                            : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                            }`}
                    >
                        {settleMutation.isPending ? (
                            'Settling...'
                        ) : isSettled ? (
                            <>
                                <Check className="w-4 h-4 inline mr-1" />
                                Settled
                            </>
                        ) : (
                            'Mark Settled'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

function AddMemberModal({ groupId, onClose }: { groupId: string; onClose: () => void }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');

    const addMutation = useMutation({
        mutationFn: () => api.addMember(groupId, { name, email: email || undefined }),
        onSuccess: () => onClose(),
    });

    return (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-4 z-50">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md animate-slide-up">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="font-display text-xl font-bold">Add Member</h2>
                        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
                            ✕
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="label">Name *</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="input"
                                placeholder="Member name"
                                required
                            />
                        </div>

                        <div>
                            <label className="label">Email (optional)</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="input"
                                placeholder="member@example.com"
                            />
                        </div>

                        <div className="flex gap-3 pt-4">
                            <button type="button" onClick={onClose} className="btn-secondary flex-1">
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => addMutation.mutate()}
                                disabled={!name.trim() || addMutation.isPending}
                                className="btn-primary flex-1"
                            >
                                {addMutation.isPending ? 'Adding...' : 'Add Member'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
