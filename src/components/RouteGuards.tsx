import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-teal-800 dark:border-slate-700 dark:border-t-teal-400" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading Campus Reserve...</p>
      </div>
    </div>
  );
}

/**
 * Requires an authenticated session. Redirects to /login and preserves the intended path.
 */
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/**
 * Prevents logged-in users from visiting Sign In or Sign Up pages.
 */
export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (user) {
    const state = location.state as { from?: { pathname: string; search?: string } } | null;
    const target = state?.from
      ? `${state.from.pathname}${state.from.search ?? ''}`
      : '/dashboard';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

/**
 * Enforces Admin role on admin-only routes in addition to PostgreSQL RLS.
 */
export function AdminRoute() {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!profile || profile.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
