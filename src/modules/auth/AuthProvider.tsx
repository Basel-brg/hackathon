"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import type { User as FirebaseUser } from "firebase/auth";
import { fetchJson } from "@/lib/api-client";
import { getFirebaseAuth, hasFirebaseClientConfig } from "@/lib/firebase-client";
import type { AppUser } from "./auth.types";

export interface AuthContextValue {
  user: AppUser | null;
  idToken: string | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, name?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const syncSeqRef = useRef(0);

  const syncFirebaseSession = useCallback(
    async (firebaseUser: FirebaseUser, forceRefresh = false): Promise<void> => {
      const seq = ++syncSeqRef.current;
      let token = await firebaseUser.getIdToken(forceRefresh);
      const { user: syncedUser } = await fetchJson<{ user: AppUser }>("/api/auth/sync", {
        method: "POST",
        token,
      });

      const tokenResult = await firebaseUser.getIdTokenResult();
      if (tokenResult.claims.role !== syncedUser.role) {
        token = await firebaseUser.getIdToken(true);
      }

      if (seq !== syncSeqRef.current) {
        return;
      }

      setUser(syncedUser);
      setIdToken(token);
    },
    [],
  );

  useEffect(() => {
    if (!hasFirebaseClientConfig()) {
      console.warn(
        "Firebase client config is missing in .env.local; running storefront in guest mode.",
      );
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!firebaseUser) {
        syncSeqRef.current += 1;
        setUser(null);
        setIdToken(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      void syncFirebaseSession(firebaseUser)
        .catch((err: unknown) => {
          console.error("Failed to sync authenticated user:", err);
          setUser(null);
          setIdToken(null);
        })
        .finally(() => {
          setLoading(false);
        });
    });

    return () => {
      unsubscribe();
    };
  }, [syncFirebaseSession]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<void> => {
      const cred = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      await syncFirebaseSession(cred.user);
    },
    [syncFirebaseSession],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, name?: string): Promise<void> => {
      const cred = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
      const trimmedName = name?.trim() ?? "";
      if (trimmedName.length > 0) {
        await updateProfile(cred.user, { displayName: trimmedName });
      }
      await syncFirebaseSession(cred.user, true);
    },
    [syncFirebaseSession],
  );

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(getFirebaseAuth(), provider);
    await syncFirebaseSession(cred.user);
  }, [syncFirebaseSession]);

  const logout = useCallback(async (): Promise<void> => {
    syncSeqRef.current += 1;
    await signOut(getFirebaseAuth());
    setUser(null);
    setIdToken(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<void> => {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser) {
      syncSeqRef.current += 1;
      setUser(null);
      setIdToken(null);
      return;
    }
    await syncFirebaseSession(currentUser, true);
  }, [syncFirebaseSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      idToken,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      logout,
      refreshUser,
    }),
    [user, idToken, loading, signInWithEmail, signUpWithEmail, signInWithGoogle, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
