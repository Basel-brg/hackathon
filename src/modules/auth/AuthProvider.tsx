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
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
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
  signInProviders: string[];
  canChangePassword: boolean;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  sendPasswordReset: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GOOGLE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  "auth/popup-blocked":
    "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.",
  "auth/operation-not-supported-in-environment":
    "Google sign-in isn't supported in this browser. Open the site in Safari or Chrome, or use email.",
  "auth/unauthorized-domain":
    "Google sign-in isn't enabled for this domain yet. Please use email for now.",
  "auth/account-exists-with-different-credential":
    "This email is already registered with a password. Sign in with email instead.",
  "auth/internal-error": "Google sign-in failed. Please try again.",
};

// Firebase errors otherwise surface as raw "Firebase: Error (auth/…)" strings.
// Codes the login page already maps (e.g. popup-closed-by-user) pass through unchanged.
function toFriendlyGoogleError(err: unknown): unknown {
  const code =
    typeof err === "object" && err !== null && "code" in err && typeof err.code === "string"
      ? err.code
      : "";
  const message = GOOGLE_ERROR_MESSAGES[code];
  return message !== undefined ? new Error(message) : err;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [signInProviders, setSignInProviders] = useState<string[]>([]);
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
      setSignInProviders(firebaseUser.providerData.map((p) => p.providerId));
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
        setSignInProviders([]);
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
    provider.setCustomParameters({ prompt: "select_account" });
    let cred;
    try {
      cred = await signInWithPopup(getFirebaseAuth(), provider);
    } catch (err) {
      throw toFriendlyGoogleError(err);
    }
    await syncFirebaseSession(cred.user);
  }, [syncFirebaseSession]);

  const logout = useCallback(async (): Promise<void> => {
    syncSeqRef.current += 1;
    await signOut(getFirebaseAuth());
    setUser(null);
    setIdToken(null);
    setSignInProviders([]);
  }, []);

  const refreshUser = useCallback(async (): Promise<void> => {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser) {
      syncSeqRef.current += 1;
      setUser(null);
      setIdToken(null);
      setSignInProviders([]);
      return;
    }
    await syncFirebaseSession(currentUser, true);
  }, [syncFirebaseSession]);

  const canChangePassword = signInProviders.includes("password");

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      const currentUser = getFirebaseAuth().currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error("You need to be signed in with an email to change your password.");
      }
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
    },
    [],
  );

  const sendPasswordReset = useCallback(async (): Promise<void> => {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error("No email address is available for this account.");
    }
    await sendPasswordResetEmail(getFirebaseAuth(), currentUser.email);
  }, []);

  const updateDisplayName = useCallback(async (name: string): Promise<void> => {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser) {
      throw new Error("You need to be signed in.");
    }
    await updateProfile(currentUser, { displayName: name });
  }, []);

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
      signInProviders,
      canChangePassword,
      changePassword,
      sendPasswordReset,
      updateDisplayName,
    }),
    [
      user,
      idToken,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      logout,
      refreshUser,
      signInProviders,
      canChangePassword,
      changePassword,
      sendPasswordReset,
      updateDisplayName,
    ],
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
