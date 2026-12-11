import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthResponse, AuthUser } from '@chula/shared-types';
import { ApiClientError, apiRequest } from '../lib/api';
import { storage } from '../lib/storage';

const TOKENS_KEY = 'chula.auth.tokens';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
}

interface Session {
  tokens: StoredTokens;
  user: AuthUser;
}

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; displayName: string }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<Session>;
  authedFetch: <T>(
    path: string,
    options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; headers?: Record<string, string> },
  ) => Promise<T>;
  setUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const sessionRef = useRef<Session | null>(null);
  const refreshInFlight = useRef<Promise<Session> | null>(null);

  const applySession = useCallback(async (next: Session | null) => {
    sessionRef.current = next;
    setSession(next);
    setStatus(next ? 'authenticated' : 'anonymous');
    if (next) {
      await storage.set(TOKENS_KEY, JSON.stringify(next.tokens));
    } else {
      await storage.remove(TOKENS_KEY);
    }
  }, []);

  const toSession = useCallback((auth: AuthResponse): Session => {
    return {
      user: auth.user,
      tokens: {
        accessToken: auth.accessToken,
        refreshToken: auth.refreshToken,
        accessExpiresAt: Date.now() + auth.accessExpiresInSeconds * 1_000,
      },
    };
  }, []);

  const refresh = useCallback(async (): Promise<Session> => {
    if (refreshInFlight.current) return refreshInFlight.current;
    const current = sessionRef.current;
    if (!current) throw new ApiClientError('Sessão terminada.', 'NO_SESSION', 401);

    const promise = (async () => {
      const auth = await apiRequest<AuthResponse>('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: current.tokens.refreshToken },
      });
      const next = toSession(auth);
      await applySession(next);
      return next;
    })();

    refreshInFlight.current = promise;
    try {
      return await promise;
    } catch (error) {
      await applySession(null);
      throw error;
    } finally {
      refreshInFlight.current = null;
    }
  }, [applySession, toSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password, deviceLabel: 'mobile' },
      });
      await applySession(toSession(auth));
    },
    [applySession, toSession],
  );

  const register = useCallback(
    async (input: { email: string; password: string; displayName: string }) => {
      await apiRequest<{ status: string }>('/auth/register', {
        method: 'POST',
        body: { ...input, locale: 'pt-PT' },
      });
    },
    [],
  );

  const logout = useCallback(async () => {
    const current = sessionRef.current;
    if (current) {
      try {
        await apiRequest<void>('/auth/logout', {
          method: 'POST',
          token: current.tokens.accessToken,
        });
      } catch {
        // Mesmo que a rede falhe, limpamos a sessão local.
      }
    }
    await applySession(null);
  }, [applySession]);

  const authedFetch = useCallback(
    async <T,>(
      path: string,
      options: {
        method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
        body?: unknown;
        headers?: Record<string, string>;
      } = {},
    ): Promise<T> => {
      const current = sessionRef.current;
      if (!current) throw new ApiClientError('Sessão terminada.', 'NO_SESSION', 401);
      try {
        return await apiRequest<T>(path, {
          ...options,
          token: current.tokens.accessToken,
        });
      } catch (error) {
        if (!(error instanceof ApiClientError) || error.status !== 401) throw error;
        const refreshed = await refresh();
        return apiRequest<T>(path, {
          ...options,
          token: refreshed.tokens.accessToken,
        });
      }
    },
    [refresh],
  );

  const setUser = useCallback((user: AuthUser) => {
    const current = sessionRef.current;
    if (!current) return;
    sessionRef.current = { ...current, user };
    setSession(sessionRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const restore = async (): Promise<void> => {
      const raw = await storage.get(TOKENS_KEY);
      if (!raw) {
        if (!cancelled) setStatus('anonymous');
        return;
      }
      let tokens: StoredTokens;
      try {
        tokens = JSON.parse(raw) as StoredTokens;
      } catch {
        await applySession(null);
        return;
      }

      const provisional: Session = {
        tokens,
        user: {
          id: '',
          email: '',
          role: 'USER',
          status: 'ACTIVE',
          emailVerified: false,
          profile: { displayName: '', locale: 'pt-PT', theme: 'system', timezone: 'Europe/Lisbon', photoPath: null },
        },
      };
      sessionRef.current = provisional;

      try {
        const user = await apiRequest<AuthUser>('/users/me', { token: tokens.accessToken });
        if (cancelled) return;
        await applySession({ tokens, user });
      } catch {
        try {
          const refreshed = await refresh();
          if (!cancelled) await applySession(refreshed);
        } catch {
          if (!cancelled) await applySession(null);
        }
      }
    };

    void restore();
    return () => {
      cancelled = true;
    };
    // A restauração corre uma única vez no arranque.
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      login,
      register,
      logout,
      refresh,
      authedFetch,
      setUser,
    }),
    [status, session?.user, login, register, logout, refresh, authedFetch, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth fora de AuthProvider');
  return context;
}
