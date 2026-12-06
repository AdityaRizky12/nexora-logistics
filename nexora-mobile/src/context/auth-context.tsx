import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  fetchCourierProfile,
  loginCourier,
  setUnauthorizedHandler,
} from "@/lib/api";
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "@/lib/storage";
import type { MobileCourierUser } from "@/lib/types";

interface AuthContextValue {
  user: MobileCourierUser | null;
  token: string | null;
  isLoading: boolean;
  authNotice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: (notice?: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  setAuthNotice: (notice: string | null) => void;
  clearAuthNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MobileCourierUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const signOut = useCallback(async (notice?: string) => {
    await clearStoredToken();
    setToken(null);
    setUser(null);
    if (notice) {
      setAuthNotice(notice);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await signOut("Sesi login Anda berakhir. Silakan masuk kembali.");
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [signOut]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        const stored = await getStoredToken();
        if (!stored) {
          return;
        }

        const profile = await fetchCourierProfile(stored);
        if (!active) return;

        setToken(stored);
        setUser(profile);
      } catch {
        await clearStoredToken();
        if (!active) return;
        setToken(null);
        setUser(null);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    bootstrapSession();

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await loginCourier(email.trim(), password);
    await setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setAuthNotice(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const profile = await fetchCourierProfile(token);
    setUser(profile);
  }, [token]);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        authNotice,
        signIn,
        signOut,
        refreshProfile,
        setAuthNotice,
        clearAuthNotice,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}
