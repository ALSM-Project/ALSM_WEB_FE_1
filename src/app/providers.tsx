import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '@/features/auth/services/auth.service';
import { apiClient } from '@/services/api/apiClient';
import { tokenStore } from '@/services/api/tokenStore';
import { approvedCallback, fragmentHandoff, preferredOrigin } from './handoffUrl';
import {
  isMfaChallenge,
  type AuthState,
  type LoginCredentials,
  type LoginResult,
  type RegisterData,
  type RegisterResponse,
  type User,
} from '@/features/auth/types/auth';

interface AuthContextType extends AuthState {
  token?: string | null;
  login: (credentials: LoginCredentials) => Promise<LoginResult>;
  verifyMfaLogin: (mfaToken: string, code: string) => Promise<User | null>;
  register: (data: RegisterData) => Promise<RegisterResponse>;
  verifyEmail: (email: string, code: string) => Promise<User | null>;
  resendVerification: (email: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);


import { NavigationProvider } from '@/context/NavigationContext';

/**
 * Check if a user is an internal staff, sales, or platform admin.
 */
export function isUserStaffOrAdmin(u: User | null | undefined): boolean {
  if (!u) return false;
  const roles = (u.roles || []).map((r) => String(r).toUpperCase());
  const role = (u.role || '').toUpperCase();
  const internalRoles = [
    'ADMIN',
    'SYSTEM_ADMIN',
    'TEAM_LEAD',
    'STAFF',
    'CONVERSION_STAFF',
    'SALES_MANAGER',
    'INTERNAL_SALES',
    'INTERNAL_SUPPORT',
    'SALES_REP',
  ];

  return Boolean(
    u.isPlatformAdmin ||
      internalRoles.includes(role) ||
      roles.some((r) => internalRoles.includes(r)),
  );
}

/**
 * Check if a user is an external partner organization representative.
 */
export function isUserPartner(u: User | null | undefined): boolean {
  if (!u) return false;
  // Never treat platform admins or internal staff as external partners
  if (isUserStaffOrAdmin(u)) return false;
  if (u.hasWeb3Access) return true;
  const roles = (u.roles || []).map((r) => String(r).toUpperCase());
  const role = (u.role || '').toUpperCase();
  // Only explicitly designated enterprise partner roles, NOT regular self-service organization owners
  const partnerRoles = ['PARTNER', 'ENTERPRISE_CUSTOMER', 'ENTERPRISE_ADMIN'];
  return partnerRoles.includes(role) || roles.some((r) => partnerRoles.includes(r));
}

export function getTargetHandoffUrl(user: User | null | undefined): string | null {
  if (!user) return null;
  const staff = isUserStaffOrAdmin(user);
  const partner = isUserPartner(user) || user.hasWeb3Access;
  const returnTo = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('returnTo');
  const requested = approvedCallback(returnTo);
  if (requested) return (requested.portal === 'staff' ? staff : partner) ? requested.url.href : null;
  if (staff) return new URL('/auth/callback', preferredOrigin('staff')).href;
  if (partner) return new URL('/auth/callback', preferredOrigin('workspace')).href;
  return null;
}

export async function redirectUserToPortal(targetUrl: string): Promise<void> {
  const target = approvedCallback(targetUrl);
  if (!target) return;
  await tokenStore.handoff((tokens) => window.location.assign(fragmentHandoff(target.url, tokens)));
}

const redirectAdminToStaffPortal = redirectUserToPortal;


export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // On load: restore the session if a refresh token exists.
  useEffect(() => {
    let cancelled = false;

    apiClient.setAuthFailureHandler(() => {
      setUser(null);
    });

    const epoch = tokenStore.epoch();
    const unsubscribe = tokenStore.subscribe(() => {
      if (!tokenStore.getRefreshToken() && !tokenStore.isLogoutPending()) setUser(null);
      if (tokenStore.requiresPasswordChange()) {
        const currentEpoch = tokenStore.epoch();
        void authService.getCurrentUser().then((restricted) => {
          if (!cancelled && currentEpoch === tokenStore.epoch() && tokenStore.requiresPasswordChange()) {
            setUser(restricted);
            setIsLoading(false);
          }
        }).catch(() => {});
      }
    });

    (async () => {
      const refreshToken = tokenStore.getRefreshToken();
      if (refreshToken) {
        try {
          const tokens = await apiClient.refreshSession();
          if (!tokens || cancelled || epoch !== tokenStore.epoch() || !tokenStore.getRefreshToken()) return;
          const me = await authService.getCurrentUser();
          if (cancelled || epoch !== tokenStore.epoch() || !tokenStore.getRefreshToken()) return;

          // Internal Staff / Sales / Admin users: redirect to FE2 Staff Portal.
          const targetHandoff = getTargetHandoffUrl(me);
          if (targetHandoff) {
            redirectAdminToStaffPortal(targetHandoff);
            return;
          }

          if (!cancelled) setUser(me);
        } catch {
          if (!cancelled && epoch === tokenStore.epoch()) setUser(null);
        }
      }
    })().finally(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleLogin = useCallback(async (credentials: LoginCredentials): Promise<LoginResult> => {
    const result = await authService.login(credentials);
    if (isMfaChallenge(result)) {
      return result;
    }

    // Internal Staff / Sales / Admin users: redirect to FE2 Staff Portal.
    const targetHandoff = getTargetHandoffUrl(result);
    if (targetHandoff) {
      await redirectAdminToStaffPortal(targetHandoff);
      return result;
    }

    setUser(result);
    return result;
  }, []);

  const handleVerifyMfaLogin = useCallback(async (mfaToken: string, code: string): Promise<User | null> => {
    const loggedInUser = await authService.verifyMfaLogin(mfaToken, code);

    const targetHandoff = getTargetHandoffUrl(loggedInUser);
    if (targetHandoff) {
      await redirectAdminToStaffPortal(targetHandoff);
      return loggedInUser;
    }

    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const handleRegister = useCallback(async (data: RegisterData): Promise<RegisterResponse> => {
    return authService.register(data);
  }, []);

  const handleVerifyEmail = useCallback(async (email: string, code: string): Promise<User | null> => {
    const verifiedUser = await authService.verifyEmail(email, code);
    const targetHandoff = getTargetHandoffUrl(verifiedUser);
    if (targetHandoff) {
      await redirectAdminToStaffPortal(targetHandoff);
      return verifiedUser;
    }
    setUser(verifiedUser);
    return verifiedUser;
  }, []);

  const handleResendVerification = useCallback(async (email: string): Promise<void> => {
    await authService.resendVerification(email);
  }, []);

  const handleLoginWithGoogle = useCallback(async (idToken: string): Promise<LoginResult> => {
    const result = await authService.loginWithGoogle(idToken);
    if (isMfaChallenge(result)) {
      return result;
    }

    const targetHandoff = getTargetHandoffUrl(result);
    if (targetHandoff) {
      await redirectUserToPortal(targetHandoff);
      return result;
    }

    setUser(result);
    return result;
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      if (typeof window !== 'undefined' && (window as any).google?.accounts?.id?.disableAutoSelect) {
        try {
          (window as any).google.accounts.id.disableAutoSelect();
        } catch {
          // ignore
        }
      }
      try {
        await authService.logout();
      } catch (err) {
        console.warn('Backend session revocation failed, proceeding with client cleanup:', err);
      }
    } finally {
      tokenStore.clear();
      setUser(null);
    }
  }, []);

  const handleRefreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const me = await authService.getCurrentUser();
      setUser(me);
      const targetHandoff = getTargetHandoffUrl(me);
      if (targetHandoff) redirectUserToPortal(targetHandoff);
      return me;
    } catch {
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        error: null,
        token: tokenStore.getAccessToken(),
        login: handleLogin,
        verifyMfaLogin: handleVerifyMfaLogin,
        register: handleRegister,
        verifyEmail: handleVerifyEmail,
        resendVerification: handleResendVerification,
        loginWithGoogle: handleLoginWithGoogle,
        logout: handleLogout,
        refreshUser: handleRefreshUser,
      }}
    >

      {user?.mustChangePassword ? children : <NavigationProvider>{children}</NavigationProvider>}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AppProviders');
  }
  return context;
};

