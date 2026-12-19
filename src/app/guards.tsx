import { consumeHandoff, localDestination } from './handoffUrl';
import React, { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, getTargetHandoffUrl, redirectUserToPortal } from '@/app/providers';
import { tokenStore } from '@/services/api/tokenStore';
import { ChangePasswordPage } from '@/features/account/pages/ChangePasswordPage';
import { ROUTES } from '@/shared/constants/routes';
import { AccessDeniedPage } from '@/shared/pages/AccessDeniedPage';

// Route guards (FE guideline 03 §5). The frontend guard is a UX concern only —
// the backend remains the real security boundary.

/** Wraps authenticated routes; redirects to /login and remembers returnTo. */
export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  // Don't redirect before bootstrap resolves (FE guideline 03 §8).
  if (isLoading) {
    return <RouteLoading />;
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={ROUTES.PUBLIC.LOGIN} state={{ returnTo }} replace />;
  }

  if (user?.mustChangePassword) {
    if (location.pathname !== '/account/security/password') return <Navigate to="/account/security/password" replace />;
    return <ChangePasswordPage />;
  }

  const targetHandoff = getTargetHandoffUrl(user);
  if (targetHandoff) {
    redirectUserToPortal(targetHandoff);
    return <RouteLoading />;
  }

  return <Outlet />;
};

/** Wraps guest-only routes (login/register); redirects authenticated users away. */
export const GuestRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (isAuthenticated) {
    if (user?.mustChangePassword) return <Navigate to="/account/security/password" replace />;
if (location.pathname === '/verify-email' && location.hash.includes('invite=')) return <Outlet />;
    const targetHandoff = getTargetHandoffUrl(user);
    if (targetHandoff) {
      redirectUserToPortal(targetHandoff);
      return <RouteLoading />;
    }
    const returnTo = (location.state as { returnTo?: string })?.returnTo;
    return <Navigate to={localDestination(returnTo) ?? ROUTES.DASHBOARD} replace />;
  }

  return <Outlet />;
};

function RouteLoading(): React.ReactElement {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB]">
      <div className="w-8 h-8 border-2 border-[#244A70] border-t-transparent rounded-full animate-spin" role="status" aria-label="Loading" />
    </div>
  );
}

export interface RoleGuardProps {
  allowedRoles: string[];
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (!user || !user.role || !allowedRoles.includes(user.role)) {
    return <AccessDeniedPage />;
  }

  return <Outlet />;
};

/** General OAuth/SSO handoff callback from Web 3 or Web 2 */
export const AuthCallbackPage = () => {
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const { accessToken, refreshToken } = consumeHandoff('/auth/callback');
    if (accessToken && refreshToken) {
      void tokenStore.acceptTokens({ accessToken, refreshToken })
        .then(() => window.location.replace('/dashboard'))
        .catch(() => window.location.replace('/login'));
    } else {
      window.location.replace('/login');
    }
  }, []);
  return <RouteLoading />;
};

/** Remediation handoff from the staff portal. Credentials never enter a query log. */
export const PasswordCallbackPage = () => {
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const { accessToken, refreshToken, hasPassword } = consumeHandoff('/auth/password-callback');
    if (accessToken && refreshToken) {
      void tokenStore.acceptTokens({ accessToken, refreshToken, mustChangePassword: true, hasPassword })
        .then(() => window.location.replace('/account/security/password'))
        .catch(() => window.location.replace('/login'));
    } else window.location.replace('/login');
  }, []);
  return <RouteLoading />;
};
