/**
 * Hook for authentication state and actions
 * Wraps Redux auth slice for component usage
 */

import { useEffect, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "@/store/store";
import {
  login as loginAction,
  register as registerAction,
  logout as logoutAction,
  checkAuthStatus,
} from "@/store/authSlice";
import { router } from "expo-router";

interface UseAuthReturn {
  user: {
    id: string;
    email: string;
    identityVerified: boolean;
    walletAddress?: string;
  } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

/**
 * Hook for authentication state and actions
 *
 * @returns Object with user state and auth functions
 */
export function useAuth(): UseAuthReturn {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated, isLoading, error } = useAppSelector(
    (state) => state.auth
  );

  // Check auth status on mount
  useEffect(() => {
    dispatch(checkAuthStatus());
  }, [dispatch]);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const result = await dispatch(loginAction({ email, password }));

        if (loginAction.fulfilled.match(result)) {
          router.replace("/(tabs)/elections");
          return true;
        }

        return false;
      } catch {
        return false;
      }
    },
    [dispatch]
  );

  const register = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const result = await dispatch(registerAction({ email, password }));

        if (registerAction.fulfilled.match(result)) {
          router.replace("/(tabs)/elections");
          return true;
        }

        return false;
      } catch {
        return false;
      }
    },
    [dispatch]
  );

  const logout = useCallback(async (): Promise<void> => {
    await dispatch(logoutAction());
    router.replace("/(auth)/login");
  }, [dispatch]);

  const refreshAuth = useCallback(async (): Promise<void> => {
    await dispatch(checkAuthStatus());
  }, [dispatch]);

  return {
    user,
    isAuthenticated,
    isLoading,
    error,
    login,
    register,
    logout,
    refreshAuth,
  };
}
