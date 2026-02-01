import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Shield, CreditCard, LogOut, ChevronRight, Check, X, Loader2 } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth.tsx';
import { api, ApiError } from '../../lib/api.ts';

export function Settings() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [showEditProfile, setShowEditProfile] = useState(false);
    const [showChangePassword, setShowChangePassword] = useState(false);

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    if (!user) return null;

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 -ml-2 rounded-full hover:bg-neutral-100"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="font-display text-2xl font-bold">Settings</h1>
            </div>

            {/* Profile Section */}
            <section className="mb-8">
                <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">
                    Profile
                </h2>
                <div className="card overflow-hidden">
                    <button
                        onClick={() => setShowEditProfile(true)}
                        className="w-full flex items-center justify-between p-4 hover:bg-neutral-50 transition-colors"
                    >
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                                <User className="w-6 h-6 text-primary-600" />
                            </div>
                            <div className="text-left">
                                <p className="font-semibold">{user.name}</p>
                                <p className="text-sm text-neutral-500">{user.email}</p>
                            </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-400" />
                    </button>
                </div>
            </section>

            {/* Account Section */}
            <section className="mb-8">
                <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">
                    Account
                </h2>
                <div className="card overflow-hidden divide-y divide-neutral-100">
                    <div className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-secondary-100 flex items-center justify-center">
                                <CreditCard className="w-5 h-5 text-secondary-600" />
                            </div>
                            <div>
                                <p className="font-medium">Plan</p>
                                <p className="text-sm text-neutral-500">
                                    {user.tier === 'paid' ? 'Pro' : 'Free'}
                                </p>
                            </div>
                        </div>
                        {user.tier === 'free' && (
                            <button className="btn-sm btn-secondary">
                                Upgrade
                            </button>
                        )}
                    </div>
                    <div className="flex items-center justify-between p-4">
                        <div>
                            <p className="font-medium">Monthly Uploads</p>
                            <p className="text-sm text-neutral-500">
                                {user.monthlyUploads} / {user.tier === 'paid' ? '∞' : '10'} used
                            </p>
                        </div>
                        <div className="w-24 h-2 bg-neutral-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-primary-400 rounded-full"
                                style={{ width: `${Math.min((user.monthlyUploads / 10) * 100, 100)}%` }}
                            ></div>
                        </div>
                    </div>
                    <div className="flex items-center justify-between p-4">
                        <div>
                            <p className="font-medium">Member Since</p>
                            <p className="text-sm text-neutral-500">
                                {new Date(user.createdAt).toLocaleDateString('en-US', {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Security Section */}
            <section className="mb-8">
                <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">
                    Security
                </h2>
                <div className="card overflow-hidden">
                    <button
                        onClick={() => setShowChangePassword(true)}
                        className="w-full flex items-center justify-between p-4 hover:bg-neutral-50 transition-colors"
                    >
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center">
                                <Shield className="w-5 h-5 text-neutral-600" />
                            </div>
                            <p className="font-medium">Change Password</p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-400" />
                    </button>
                </div>
            </section>

            {/* Logout */}
            <button
                onClick={handleLogout}
                className="w-full card flex items-center justify-center gap-2 p-4 text-red-600 hover:bg-red-50 transition-colors"
            >
                <LogOut className="w-5 h-5" />
                Log Out
            </button>

            {/* Edit Profile Modal */}
            {showEditProfile && (
                <EditProfileModal
                    currentName={user.name}
                    onClose={() => setShowEditProfile(false)}
                />
            )}

            {/* Change Password Modal */}
            {showChangePassword && (
                <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
            )}
        </div>
    );
}

function EditProfileModal({ currentName, onClose }: { currentName: string; onClose: () => void }) {
    const [name, setName] = useState(currentName);
    const [success, setSuccess] = useState(false);

    const updateMutation = useMutation({
        mutationFn: () => api.updateProfile(name),
        onSuccess: () => {
            setSuccess(true);
            setTimeout(() => {
                window.location.reload(); // Refresh to update user context
            }, 1000);
        },
    });

    return (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-4 z-50">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md animate-slide-up">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="font-display text-xl font-bold">Edit Profile</h2>
                        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {success ? (
                        <div className="py-8 text-center">
                            <div className="w-16 h-16 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Check className="w-8 h-8 text-secondary-600" />
                            </div>
                            <p className="font-semibold text-lg">Profile Updated!</p>
                        </div>
                    ) : (
                        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }}>
                            <div className="space-y-4">
                                <div>
                                    <label className="label">Name</label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        className="input"
                                        placeholder="Your name"
                                        required
                                        minLength={2}
                                    />
                                </div>

                                {updateMutation.isError && (
                                    <p className="text-red-500 text-sm">
                                        {(updateMutation.error as ApiError)?.message || 'Failed to update profile'}
                                    </p>
                                )}

                                <div className="flex gap-3 pt-4">
                                    <button type="button" onClick={onClose} className="btn-secondary flex-1">
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!name.trim() || name === currentName || updateMutation.isPending}
                                        className="btn-primary flex-1"
                                    >
                                        {updateMutation.isPending ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            'Save Changes'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [success, setSuccess] = useState(false);

    const changeMutation = useMutation({
        mutationFn: () => api.changePassword(currentPassword, newPassword),
        onSuccess: () => {
            setSuccess(true);
            setTimeout(onClose, 2000);
        },
    });

    const passwordsMatch = newPassword === confirmPassword;
    const isValidPassword = newPassword.length >= 8;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-4 z-50">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md animate-slide-up">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="font-display text-xl font-bold">Change Password</h2>
                        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {success ? (
                        <div className="py-8 text-center">
                            <div className="w-16 h-16 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Check className="w-8 h-8 text-secondary-600" />
                            </div>
                            <p className="font-semibold text-lg">Password Changed!</p>
                            <p className="text-neutral-500 text-sm mt-1">Your password has been updated.</p>
                        </div>
                    ) : (
                        <form onSubmit={(e) => { e.preventDefault(); changeMutation.mutate(); }}>
                            <div className="space-y-4">
                                <div>
                                    <label className="label">Current Password</label>
                                    <input
                                        type="password"
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        className="input"
                                        placeholder="Enter current password"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="label">New Password</label>
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className="input"
                                        placeholder="Enter new password"
                                        required
                                        minLength={8}
                                    />
                                    {newPassword && !isValidPassword && (
                                        <p className="text-amber-600 text-xs mt-1">
                                            Password must be at least 8 characters
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="label">Confirm New Password</label>
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="input"
                                        placeholder="Confirm new password"
                                        required
                                    />
                                    {confirmPassword && !passwordsMatch && (
                                        <p className="text-red-500 text-xs mt-1">
                                            Passwords do not match
                                        </p>
                                    )}
                                </div>

                                {changeMutation.isError && (
                                    <p className="text-red-500 text-sm">
                                        {(changeMutation.error as ApiError)?.message || 'Failed to change password'}
                                    </p>
                                )}

                                <div className="flex gap-3 pt-4">
                                    <button type="button" onClick={onClose} className="btn-secondary flex-1">
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={
                                            !currentPassword ||
                                            !isValidPassword ||
                                            !passwordsMatch ||
                                            changeMutation.isPending
                                        }
                                        className="btn-primary flex-1"
                                    >
                                        {changeMutation.isPending ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            'Update Password'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
