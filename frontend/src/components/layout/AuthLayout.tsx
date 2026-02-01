import { Outlet } from 'react-router-dom';
import { AuthProvider } from '../../hooks/useAuth.tsx';

export function AuthLayout() {
    return (
        <AuthProvider>
            <div className="min-h-screen bg-neutral-50">
                <Outlet />
            </div>
        </AuthProvider>
    );
}
