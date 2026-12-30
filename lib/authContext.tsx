'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import { toast } from 'sonner';
import { api, AuthUserData } from '@/lib/api';
import { getStoredLanguage, translate } from '@/lib/i18n';

export type UserRole = 'developer' | 'admin' | 'manager' | 'staff' | 'customer' | 'engineer';

export interface AuthContextType {
  user: AuthUserData | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  role: UserRole;
  isDeveloper: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  isViewer: boolean;
  isCustomer: boolean;
  isEngineer: boolean;
  isPortalUser: boolean;
  canEditInvoice: boolean;
  canDeleteInvoice: boolean;
  canCreateInvoice: boolean;
  canApproveInvoice: boolean;
  canModifyData: boolean;
  isImpersonating: boolean;
  login: (usernameOrPhone: string, password?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  enterShopSession: (newToken: string, newUser: AuthUserData) => void;
  exitImpersonation: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'dokan_auth_token';
const USER_KEY = 'dokan_auth_user';
const LAST_ACTIVITY_KEY = 'dokan_last_activity';
const LAST_SHOP_KEY = 'dokan_last_shop_id';
const DEV_BACKUP_TOKEN_KEY = 'dokan_dev_backup_token';
const DEV_BACKUP_USER_KEY = 'dokan_dev_backup_user';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes auto-logout

const PUBLIC_ROUTES = ['/login', '/privacy-policy', '/support', '/install'];
const isPublicRoute = (p: string | null) =>
  Boolean(p && PUBLIC_ROUTES.some((route) => p === route || p.startsWith(`${route}/`)));

function clearShopScopedCaches() {
  if (typeof window === 'undefined') return;
  const exactKeys = [
    'dokan_shop_settings_cache',
    'dokan_hawlat_items',
    'shopInfo',
    'waive_pin',
    'commission_pin',
    'dokan_purchase_defaults_rod',
    'dokan_purchase_defaults_cement',
  ];
  for (const k of exactKeys) {
    try {
      localStorage.removeItem(k);
    } catch {}
  }
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('dokan_sales_')) {
        localStorage.removeItem(key);
      }
    }
  } catch {}
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUserData | null>(null);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loaderLang, setLoaderLang] = useState<'bn' | 'en'>('bn');
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setLoaderLang(getStoredLanguage());
  }, []);

  const clearStoredAuth = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(LAST_ACTIVITY_KEY);
      sessionStorage.removeItem(DEV_BACKUP_TOKEN_KEY);
      sessionStorage.removeItem(DEV_BACKUP_USER_KEY);
      // Also clear any legacy persistent localStorage tokens
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(DEV_BACKUP_TOKEN_KEY);
      localStorage.removeItem(DEV_BACKUP_USER_KEY);
    } catch {}
  }, []);

  // Hydrate from sessionStorage on client side (requires fresh login on new browser session)
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Clean up any legacy persistent localStorage auth tokens
        try {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          localStorage.removeItem(DEV_BACKUP_TOKEN_KEY);
          localStorage.removeItem(DEV_BACKUP_USER_KEY);
        } catch {}

        const savedToken = sessionStorage.getItem(TOKEN_KEY);
        const savedUser = sessionStorage.getItem(USER_KEY);
        const lastActivityRaw = sessionStorage.getItem(LAST_ACTIVITY_KEY);
        const lastActivity = lastActivityRaw ? Number(lastActivityRaw) : 0;

        if (savedToken && savedUser) {
          // Check if current tab session expired due to inactivity
          if (lastActivity && Date.now() - lastActivity > INACTIVITY_TIMEOUT_MS) {
            clearStoredAuth();
            setToken(null);
            setUser(null);
            return;
          }

          // Verify with backend before confirming state
          try {
            const verifyPromise = api.auth.me();
            const timeoutPromise = new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('AUTH_TIMEOUT')), 5000)
            );

            const freshUser = await Promise.race([verifyPromise, timeoutPromise]);
            if (freshUser) {
              setToken(savedToken);
              setUser(freshUser);
              setIsImpersonating(Boolean(sessionStorage.getItem(DEV_BACKUP_TOKEN_KEY)));
              sessionStorage.setItem(USER_KEY, JSON.stringify(freshUser));
              sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
            }
          } catch (e: any) {
            if (e?.message === 'AUTH_TIMEOUT') {
              // Temporary backend wake-up delay: fallback to active sessionStorage user
              setToken(savedToken);
              try {
                setUser(JSON.parse(savedUser));
                sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
              } catch {
                clearStoredAuth();
                setToken(null);
                setUser(null);
              }
            } else {
              // Invalid / expired / unauthorized token -> require login
              clearStoredAuth();
              setToken(null);
              setUser(null);
            }
          }
        } else {
          setToken(null);
          setUser(null);
        }
      } catch (e) {
        console.error('Error reading auth from sessionStorage:', e);
        clearStoredAuth();
        setToken(null);
        setUser(null);
      } finally {
        setIsInitialized(true);
      }
    };

    initAuth();
  }, [clearStoredAuth]);

  // Listen for unauthorized 401 events dispatched from API calls
  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
      setIsImpersonating(false);
      clearStoredAuth();
      if (!isPublicRoute(pathname)) {
        router.replace('/login');
      }
    };

    window.addEventListener('dokan:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('dokan:unauthorized', handleUnauthorized);
  }, [pathname, router, clearStoredAuth]);

  // Inactivity Auto-Logout (30 minutes of no user interaction)
  useEffect(() => {
    if (!user || !token) return;

    let lastRecorded = Date.now();
    try {
      sessionStorage.setItem(LAST_ACTIVITY_KEY, String(lastRecorded));
    } catch {}

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastRecorded >= 15000) {
        lastRecorded = now;
        try {
          sessionStorage.setItem(LAST_ACTIVITY_KEY, String(now));
        } catch {}
      }
    };

    const checkInactivity = () => {
      try {
        const raw = sessionStorage.getItem(LAST_ACTIVITY_KEY);
        const last = raw ? Number(raw) : lastRecorded;
        if (Date.now() - last >= INACTIVITY_TIMEOUT_MS) {
          api.auth.logout().catch(() => {});
          setToken(null);
          setUser(null);
          setIsImpersonating(false);
          clearStoredAuth();
          clearShopScopedCaches();
          toast.info(translate(getStoredLanguage(), 'auth.autoLogoutInactivity'));
          router.replace('/login');
        }
      } catch {}
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(checkInactivity, 30000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [user, token, router, clearStoredAuth]);

  // Route Protection & Role-Based Auto-Routing
  useEffect(() => {
    if (!isInitialized) return;

    // Allow anyone (logged in or logged out) to view public legal, support & app install pages
    if (
      pathname === '/privacy-policy' ||
      pathname?.startsWith('/privacy-policy/') ||
      pathname === '/support' ||
      pathname?.startsWith('/support/') ||
      pathname === '/install' ||
      pathname?.startsWith('/install/')
    ) {
      return;
    }

    const userIsPortal = !!user && (user.role === 'customer' || user.role === 'engineer');

    if (!user && !isPublicRoute(pathname)) {
      router.replace('/login');
    } else if (userIsPortal) {
      if (!pathname.startsWith('/portal')) {
        router.replace('/portal');
      }
    } else if (user && user.role === 'developer' && !user.shop && pathname !== '/super-admin') {
      router.replace('/super-admin');
    } else if (user && (pathname === '/login' || pathname.startsWith('/portal'))) {
      router.replace('/');
    }
  }, [isInitialized, user, pathname, router]);

  const login = async (usernameOrPhone: string, password = ''): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await api.auth.login(usernameOrPhone, password);
      if (res && res.token && res.user) {
        const nextShopId = String(res.user.shop?.id || '');
        const prevShopId = localStorage.getItem(LAST_SHOP_KEY) || '';
        if (nextShopId !== prevShopId) {
          clearShopScopedCaches();
        }
        localStorage.setItem(LAST_SHOP_KEY, nextShopId);
        setToken(res.token);
        setUser(res.user);
        sessionStorage.setItem(TOKEN_KEY, res.token);
        sessionStorage.setItem(USER_KEY, JSON.stringify(res.user));
        sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        return true;
      }
      return false;
    } catch (err: any) {
      console.error('Login error:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await api.auth.logout().catch(() => {});
    } finally {
      setToken(null);
      setUser(null);
      setIsImpersonating(false);
      clearStoredAuth();
      clearShopScopedCaches();
      setIsLoading(false);
      router.push('/login');
    }
  };

  const enterShopSession = (newToken: string, newUser: AuthUserData) => {
    const curToken = sessionStorage.getItem(TOKEN_KEY);
    const curUser = sessionStorage.getItem(USER_KEY);
    if (curToken && curUser && !sessionStorage.getItem(DEV_BACKUP_TOKEN_KEY)) {
      sessionStorage.setItem(DEV_BACKUP_TOKEN_KEY, curToken);
      sessionStorage.setItem(DEV_BACKUP_USER_KEY, curUser);
    }
    clearShopScopedCaches();
    localStorage.setItem(LAST_SHOP_KEY, String(newUser.shop?.id || ''));
    sessionStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(newUser));
    sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    setToken(newToken);
    setUser(newUser);
    setIsImpersonating(true);
    router.push('/');
  };

  const exitImpersonation = () => {
    const devToken = sessionStorage.getItem(DEV_BACKUP_TOKEN_KEY);
    const devUserStr = sessionStorage.getItem(DEV_BACKUP_USER_KEY);
    if (!devToken || !devUserStr) return;
    try {
      const devUser = JSON.parse(devUserStr) as AuthUserData;
      clearShopScopedCaches();
      localStorage.setItem(LAST_SHOP_KEY, String(devUser.shop?.id || ''));
      sessionStorage.setItem(TOKEN_KEY, devToken);
      sessionStorage.setItem(USER_KEY, devUserStr);
      sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
      sessionStorage.removeItem(DEV_BACKUP_TOKEN_KEY);
      sessionStorage.removeItem(DEV_BACKUP_USER_KEY);
      setToken(devToken);
      setUser(devUser);
      setIsImpersonating(false);
      router.push('/super-admin');
    } catch {
      // Ignore parse errors
    }
  };

  const refreshUser = async () => {
    try {
      const userData = await api.auth.me();
      if (userData) {
        setUser(userData);
        sessionStorage.setItem(USER_KEY, JSON.stringify(userData));
      }
    } catch (e) {
      console.warn('Failed to refresh user:', e);
    }
  };

  // Determine computed role
  const role: UserRole = (user?.role as UserRole) || (user?.is_superuser ? 'developer' : 'admin');
  const isDeveloper = role === 'developer' || !!user?.is_superuser;
  const isAdmin = role === 'admin' || isDeveloper;
  const isManager = role === 'manager';
  const isCustomer = role === 'customer';
  const isEngineer = role === 'engineer';
  const isPortalUser = isCustomer || isEngineer;
  const isStaff = (role === 'staff' || (role as string) === 'viewer') && !isAdmin && !isDeveloper && !isManager && !isPortalUser;
  const isViewer = isStaff || isPortalUser;

  const canEditInvoice = isAdmin || isDeveloper;
  const canDeleteInvoice = isDeveloper;
  const canCreateInvoice = isAdmin || isDeveloper || isManager;
  const canApproveInvoice = isAdmin || isDeveloper || isManager;
  const canModifyData = isAdmin || isDeveloper || isManager;

  const isProtected = !isPublicRoute(pathname);
  const shouldShowLoader = !isInitialized || (isProtected && !user);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading: isLoading || !isInitialized,
        role,
        isDeveloper,
        isAdmin,
        isManager,
        isStaff,
        isViewer,
        isCustomer,
        isEngineer,
        isPortalUser,
        canEditInvoice,
        canDeleteInvoice,
        canCreateInvoice,
        canApproveInvoice,
        canModifyData,
        isImpersonating,
        login,
        logout,
        refreshUser,
        enterShopSession,
        exitImpersonation,
      }}
    >
      {shouldShowLoader && isProtected ? (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8f5]">
          <div className="flex flex-col items-center gap-4 p-6 text-center animate-in fade-in duration-200">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <Image src="/logo.webp" alt="HTS GHOR" width={88} height={88} className="object-contain" priority />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-4 h-4 border-2 border-[#b88e2d] border-t-transparent rounded-full animate-spin"></div>
              <span className={`text-sm font-semibold text-[#6b583e] ${loaderLang === 'en' ? 'font-sans' : 'font-bengali'}`}>
                {translate(loaderLang, 'common.loading')}
              </span>
            </div>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
