'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { apiFetch, ApiClientError, refreshSessionSingleFlight } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import type { User } from '@/types/api';

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  logoutError: string | null;
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser?: User | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      try {
        return await apiFetch<User>('/api/v1/auth/me');
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 401) {
          if (error.code === 'ACCESS_TOKEN_EXPIRED') {
            return await refreshSessionSingleFlight();
          }
          return null;
        }
        throw error;
      }
    },
    ...(initialUser !== undefined ? { initialData: initialUser } : {}),
    staleTime: 60_000,
    retry: false,
  });

  const setUser = useCallback(
    (user: User | null) => {
      queryClient.setQueryData(queryKeys.auth.me, user);
    },
    [queryClient],
  );

  const refreshUser = useCallback(async () => {
    const user = await refreshSessionSingleFlight();
    queryClient.setQueryData(queryKeys.auth.me, user);
    return user;
  }, [queryClient]);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await apiFetch<void>('/api/v1/auth/logout', {
        method: 'POST',
        body: {},
        retryOnExpired: false,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 503) {
        setLogoutError(
          'Local session cleared, though server-side session revocation could not be confirmed.',
        );
      }
    } finally {
      queryClient.clear();
      queryClient.setQueryData(queryKeys.auth.me, null);
      setIsLoggingOut(false);
      router.push('/login');
      router.refresh();
    }
  }, [queryClient, router]);

  return (
    <AuthContext.Provider
      value={{
        user: meQuery.data ?? null,
        isLoading: meQuery.isLoading,
        isLoggingOut,
        logoutError,
        setUser,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return ctx;
}
