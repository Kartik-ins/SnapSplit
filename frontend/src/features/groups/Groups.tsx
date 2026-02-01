import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, Check, ChevronRight } from 'lucide-react';
import { api, type GroupSummary } from '../../lib/api.ts';

export function Groups() {
    const [showCreateModal, setShowCreateModal] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['groups'],
        queryFn: () => api.getGroups(),
    });

    return (
        <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <h1 className="font-display text-2xl font-bold">Your Groups</h1>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary btn-sm"
                >
                    <Plus className="w-4 h-4 mr-1" />
                    New
                </button>
            </div>

            {/* Loading */}
            {isLoading && (
                <div className="space-y-4">
                    {[1, 2].map((i) => (
                        <div key={i} className="card animate-pulse">
                            <div className="h-5 w-32 skeleton rounded mb-3"></div>
                            <div className="h-4 w-20 skeleton rounded"></div>
                        </div>
                    ))}
                </div>
            )}

            {/* Empty state */}
            {!isLoading && !data?.groups.length && (
                <div className="empty-state">
                    <div className="p-4 bg-secondary-100 rounded-full mb-4">
                        <Users className="w-8 h-8 text-secondary-500" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2">No groups yet</h3>
                    <p className="text-neutral-500 text-sm mb-4">
                        Create a group to start splitting expenses
                    </p>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="btn-primary"
                    >
                        Create Your First Group
                    </button>
                </div>
            )}

            {/* Groups list */}
            {!isLoading && data?.groups && (
                <div className="space-y-4">
                    {data.groups.map((group: GroupSummary) => (
                        <GroupCard key={group.id} group={group} />
                    ))}
                </div>
            )}

            {/* Create modal */}
            {showCreateModal && (
                <CreateGroupModal onClose={() => setShowCreateModal(false)} />
            )}
        </div>
    );
}

function GroupCard({ group }: { group: GroupSummary }) {
    const getStatusColor = (status: string) => {
        if (status === 'owed') return 'text-secondary-500';
        if (status === 'owes') return 'text-primary-500';
        return 'text-neutral-500';
    };

    const getIcon = (name: string) => {
        const lower = name.toLowerCase();
        if (lower.includes('roommate') || lower.includes('home')) return '🏠';
        if (lower.includes('trip') || lower.includes('travel')) return '🎉';
        if (lower.includes('lunch') || lower.includes('food')) return '🍕';
        if (lower.includes('office') || lower.includes('work')) return '💼';
        return '👥';
    };

    return (
        <Link to={`/groups/${group.id}`} className="block">
            <div className="card hover:shadow-soft transition-all group">
                <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                        <span className="text-xl">{getIcon(group.name)}</span>
                        <div>
                            <h3 className="font-semibold text-neutral-900 group-hover:text-primary-500 transition-colors">
                                {group.name}
                            </h3>
                            <p className="text-sm text-neutral-500">
                                {group.memberCount} member{group.memberCount !== 1 ? 's' : ''}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {group.balanceStatus === 'settled' ? (
                            <span className="flex items-center gap-1 text-secondary-500 text-sm">
                                <Check className="w-4 h-4" />
                                Settled
                            </span>
                        ) : (
                            <span className={`amount ${getStatusColor(group.balanceStatus)}`}>
                                {group.balance}
                            </span>
                        )}
                        <ChevronRight className="w-5 h-5 text-neutral-300 group-hover:text-neutral-500 transition-colors" />
                    </div>
                </div>
            </div>
        </Link>
    );
}

function CreateGroupModal({ onClose }: { onClose: () => void }) {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [members, setMembers] = useState([{ name: '', email: '' }]);

    const createMutation = useMutation({
        mutationFn: () => api.createGroup({
            name,
            members: members.filter(m => m.name.trim()).map(m => ({
                name: m.name.trim(),
                email: m.email.trim() || undefined,
            })),
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['groups'] });
            onClose();
        },
    });

    const addMember = () => {
        setMembers([...members, { name: '', email: '' }]);
    };

    const updateMember = (index: number, field: 'name' | 'email', value: string) => {
        const updated = [...members];
        updated[index][field] = value;
        setMembers(updated);
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-4 z-50">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-slide-up">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="font-display text-xl font-bold">Create Group</h2>
                        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
                            ✕
                        </button>
                    </div>

                    <form className="space-y-5">
                        <div>
                            <label className="label">Group Name *</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="input"
                                placeholder="e.g., Roommates"
                                required
                            />
                        </div>

                        <div>
                            <label className="label">Members</label>
                            <div className="space-y-3">
                                {members.map((member, i) => (
                                    <div key={i} className="flex gap-2">
                                        <input
                                            type="text"
                                            value={member.name}
                                            onChange={(e) => updateMember(i, 'name', e.target.value)}
                                            className="input flex-1"
                                            placeholder="Name"
                                        />
                                        <input
                                            type="email"
                                            value={member.email}
                                            onChange={(e) => updateMember(i, 'email', e.target.value)}
                                            className="input flex-1"
                                            placeholder="Email (optional)"
                                        />
                                    </div>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={addMember}
                                className="mt-3 text-sm text-secondary-600 font-medium hover:text-secondary-700"
                            >
                                + Add another member
                            </button>
                        </div>

                        <div className="flex gap-3 pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn-secondary flex-1"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => createMutation.mutate()}
                                disabled={!name.trim() || createMutation.isPending}
                                className="btn-primary flex-1"
                            >
                                {createMutation.isPending ? 'Creating...' : 'Create Group'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
