import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.tsx';

// Layout
import { AppLayout } from './components/layout/AppLayout.tsx';

// Pages
import { Landing } from './features/auth/Landing.tsx';
import { Login } from './features/auth/Login.tsx';
import { Register } from './features/auth/Register.tsx';
import { Timeline } from './features/timeline/Timeline.tsx';
import { Upload } from './features/upload/Upload.tsx';
import { Groups } from './features/groups/Groups.tsx';
import { GroupDetail } from './features/groups/GroupDetail.tsx';
import { SplitExpense } from './features/split/SplitExpense.tsx';
import { Settings } from './features/settings/Settings.tsx';

function App() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="flex gap-2">
          <div className="processing-dot"></div>
          <div className="processing-dot" style={{ animationDelay: '0.2s' }}></div>
          <div className="processing-dot" style={{ animationDelay: '0.4s' }}></div>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={user ? <Navigate to="/timeline" replace /> : <Landing />} />
      <Route path="/login" element={user ? <Navigate to="/timeline" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/timeline" replace /> : <Register />} />

      {/* Protected routes */}
      <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/groups/:id" element={<GroupDetail />} />
        <Route path="/split/:expenseId" element={<SplitExpense />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
