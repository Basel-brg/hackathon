"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import { profilePatchSchema } from "../account.schemas";
import type { ProfileDto } from "../account.types";
import {
  cardClass,
  errorBoxClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  successBoxClass,
} from "./styles";

function providerLabel(providerId: string): string | null {
  if (providerId === "password") return "Email/password";
  if (providerId === "google.com") return "Google";
  return null;
}

export function ProfileSection() {
  const { idToken, signInProviders, refreshUser, updateDisplayName } = useAuth();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const applyProfile = useCallback((p: ProfileDto) => {
    setProfile(p);
    setName(p.name ?? "");
    setPhone(p.phone ?? "");
  }, []);

  useEffect(() => {
    if (!idToken) return;
    let cancelled = false;
    setProfile(null);
    setLoadError(null);
    fetchJson<{ profile: ProfileDto }>("/api/account/profile", { token: idToken })
      .then((res) => {
        if (!cancelled) applyProfile(res.profile);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load your profile.");
      });
    return () => {
      cancelled = true;
    };
  }, [idToken, attempt, applyProfile]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !idToken) return;
    setSaveError(null);
    setSaved(false);

    const trimmedPhone = phone.trim();
    const parsed = profilePatchSchema.safeParse({
      name: name.trim(),
      phone: trimmedPhone.length > 0 ? trimmedPhone : null,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const field = first?.path[0];
      setSaveError(
        field === "phone"
          ? "Enter a valid phone number (7-20 digits, may include + - ( ))."
          : "Enter your full name (at least 2 characters).",
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetchJson<{ profile: ProfileDto }>("/api/account/profile", {
        method: "PATCH",
        token: idToken,
        body: JSON.stringify(parsed.data),
      });
      applyProfile(res.profile);
      try {
        await updateDisplayName(parsed.data.name ?? name.trim());
        await refreshUser();
      } catch {
        // Profile is saved server-side; display name sync is best-effort.
      }
      setSaved(true);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  const methods = signInProviders
    .map(providerLabel)
    .filter((label): label is string => label !== null);

  return (
    <section aria-labelledby="profile-heading" className="mt-6">
      <h2 id="profile-heading" className="text-lg font-semibold">
        Profile
      </h2>
      {loadError !== null ? (
        <div className="mt-4 space-y-3">
          <p role="alert" className={errorBoxClass}>
            {loadError}
          </p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className={secondaryButtonClass}>
            Retry
          </button>
        </div>
      ) : profile === null ? (
        <p className="mt-4 text-sm text-muted" role="status">
          Loading your profile…
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className={`mt-4 space-y-4 ${cardClass}`} noValidate>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-muted">Email</dt>
              <dd className="break-words font-medium">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-muted">Sign-in method</dt>
              <dd className="font-medium">{methods.length > 0 ? methods.join(", ") : "Email/password"}</dd>
            </div>
            <div>
              <dt className="text-muted">Member since</dt>
              <dd className="font-medium">{new Date(profile.createdAt).toLocaleDateString()}</dd>
            </div>
          </dl>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className={labelClass}>
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className={labelClass}>
                Phone
              </label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSaved(false);
                }}
                className={inputClass}
              />
            </div>
          </div>

          {saveError !== null && (
            <p role="alert" className={errorBoxClass}>
              {saveError}
            </p>
          )}
          {saved && (
            <p role="status" className={successBoxClass}>
              Profile saved.
            </p>
          )}

          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}
    </section>
  );
}
