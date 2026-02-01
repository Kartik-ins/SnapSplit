import { Outlet, NavLink, useLocation, Link } from 'react-router-dom';
import { Home, Plus, Users, Settings } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';

export function AppLayout() {
    const location = useLocation();
    const { user } = useAuth();

    const isUploadPage = location.pathname === '/upload';

    return (
        <div className="min-h-screen bg-neutral-50 flex flex-col">
            {/* Header */}
            <header className="bg-white border-b border-neutral-100 px-4 py-3 safe-top">
                <div className="max-w-lg mx-auto flex items-center justify-between">
                    <h1 className="font-display font-bold text-lg">✦ SnapSplit</h1>
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-neutral-500">{user?.name}</span>
                        <Link
                            to="/settings"
                            className="p-2 rounded-full hover:bg-neutral-100 transition-colors"
                            title="Settings"
                        >
                            <Settings className="w-5 h-5 text-neutral-600" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 pb-24">
                <Outlet />
            </main>

            {/* Bottom navigation */}
            {!isUploadPage && (
                <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-100 px-4 py-2 safe-bottom">
                    <div className="max-w-lg mx-auto flex justify-around items-center">
                        <NavLink
                            to="/timeline"
                            className={({ isActive }) =>
                                isActive ? 'nav-item-active' : 'nav-item hover:text-neutral-700'
                            }
                        >
                            <Home className="w-6 h-6" />
                            <span className="text-xs">Timeline</span>
                        </NavLink>

                        <NavLink
                            to="/upload"
                            className="flex items-center justify-center w-14 h-14 -mt-4 bg-neutral-950 rounded-full shadow-elevated text-white hover:bg-neutral-800 transition-colors"
                        >
                            <Plus className="w-7 h-7" />
                        </NavLink>

                        <NavLink
                            to="/groups"
                            className={({ isActive }) =>
                                isActive ? 'nav-item-active' : 'nav-item hover:text-neutral-700'
                            }
                        >
                            <Users className="w-6 h-6" />
                            <span className="text-xs">Groups</span>
                        </NavLink>
                    </div>
                </nav>
            )}
        </div>
    );
}
