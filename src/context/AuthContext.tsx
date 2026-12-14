import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { registerUnauthorizedListener } from '../services/api';
import { authService } from '../services/authService';
import { IS_DEMO_MODE } from '../services/endpoints';
import { sessionStorage } from '../services/storage';
import { UserProfile } from '../types/sgr';

interface AuthContextValue {
  user: UserProfile | null;
  isRestoringSession: boolean;
  isCoordinator: boolean;
  sessionNotice: string | null;
  pendingReviewCount: number;
  setPendingReviewCount: (count: number) => void;
  clearSessionNotice: () => void;
  signIn: (params: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);

  useEffect(() => {
    registerUnauthorizedListener((reason) => {
      setUser(null);
      setPendingReviewCount(0);
      setSessionNotice(
        reason ||
          'Tu sesión ha expirado. Inicia sesión nuevamente para continuar.',
      );
    });

    return () => {
      registerUnauthorizedListener(null);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const [accessToken, cachedUser] = await Promise.all([
          sessionStorage.getAccessToken(),
          sessionStorage.getUser(),
        ]);

        if (!accessToken) {
          return;
        }

        if (cachedUser && isMounted) {
          setUser(cachedUser);
        }

        // En modo producción (AWS), refresca el perfil si hay token guardado
        if (!IS_DEMO_MODE) {
          try {
            const freshProfile = await authService.fetchProfile();
            if (isMounted) {
              setUser(freshProfile);
              await sessionStorage.saveUser(freshProfile);
            }
          } catch {
            // Si el interceptor detectó 401 ya limpió la sesión.
            // Si fue un fallo temporal de red, conservamos el perfil en caché si existe.
            const stillHasToken = await sessionStorage.getAccessToken();
            if (!stillHasToken && isMounted) {
              setUser(null);
            }
          }
        }
      } finally {
        if (isMounted) {
          setIsRestoringSession(false);
        }
      }
    }

    restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const signIn = useCallback(
    async ({
      identifier,
      password,
      rememberMe,
    }: {
      identifier: string;
      password: string;
      rememberMe: boolean;
    }) => {
      setSessionNotice(null);
      const session = await authService.login(identifier, password);
      await sessionStorage.saveTokens(session.tokens);
      await sessionStorage.saveUser(session.user);
      await sessionStorage.saveRememberedIdentifier(rememberMe ? identifier : null);
      setUser(session.user);
    },
    [],
  );

  const signOut = useCallback(async () => {
    const refreshToken = await sessionStorage.getRefreshToken();
    await authService.logout(refreshToken);
    await sessionStorage.clearSession();
    setUser(null);
    setPendingReviewCount(0);
    setSessionNotice(null);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isRestoringSession,
      isCoordinator: user?.role === 'COORDINADOR',
      sessionNotice,
      pendingReviewCount,
      setPendingReviewCount,
      clearSessionNotice,
      signIn,
      signOut,
    }),
    [
      user,
      isRestoringSession,
      sessionNotice,
      pendingReviewCount,
      clearSessionNotice,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
