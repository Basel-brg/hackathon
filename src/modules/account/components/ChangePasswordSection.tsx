"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/modules/auth/AuthProvider";
import {
  cardClass,
  errorBoxClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  successBoxClass,
} from "./styles";

function errorCode(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  return null;
}

function friendlyAuthError(err: unknown): string {
  switch (errorCode(err)) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Current password is incorrect.";
    case "auth/weak-password":
      return "The new password is too weak. Use at least 8 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/requires-recent-login":
      return "For security, please sign out and sign in again, then retry.";
    default:
      return err instanceof Error ? err.message : "Something went wrong. Please try again.";
  }
}

export function ChangePasswordSection() {
  const { canChangePassword, changePassword, sendPasswordReset } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (current.length === 0) {
      setError("Enter your current password.");
      return;
    }
    if (next.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      setSuccess("Your password has been updated.");
    } catch (err: unknown) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setError(null);
    setSuccess(null);
    setResetting(true);
    try {
      await sendPasswordReset();
      setSuccess("Password reset email sent. Check your inbox.");
    } catch (err: unknown) {
      setError(friendlyAuthError(err));
    } finally {
      setResetting(false);
    }
  }

  return (
    <section aria-labelledby="security-heading" className="mt-8">
      <h2 id="security-heading" className="text-lg font-semibold">
        Security
      </h2>
      {!canChangePassword ? (
        <p className={`mt-4 text-sm text-muted ${cardClass}`}>
          You sign in with Google — your password is managed in your Google account.
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className={`mt-4 space-y-4 ${cardClass}`} noValidate>
          <div>
            <label htmlFor="pw-current" className={labelClass}>
              Current password
            </label>
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pw-new" className={labelClass}>
                New password
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="pw-confirm" className={labelClass}>
                Confirm new password
              </label>
              <input
                id="pw-confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {error !== null && (
            <p role="alert" className={errorBoxClass}>
              {error}
            </p>
          )}
          {success !== null && (
            <p role="status" className={successBoxClass}>
              {success}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className={primaryButtonClass}>
              {busy ? "Updating…" : "Change password"}
            </button>
            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={resetting}
              className={secondaryButtonClass}
            >
              {resetting ? "Sending…" : "Forgot your current password? Send reset email"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
