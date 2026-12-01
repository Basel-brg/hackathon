"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import type { AddressInput } from "../account.schemas";
import type { AddressDto } from "../account.types";
import { AddressForm } from "./AddressForm";
import { errorBoxClass, primaryButtonClass, secondaryButtonClass } from "./styles";

type FormMode = { kind: "closed" } | { kind: "add" } | { kind: "edit"; id: string };

export function AddressBook() {
  const { idToken } = useAuth();
  const [addresses, setAddresses] = useState<AddressDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mode, setMode] = useState<FormMode>({ kind: "closed" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(async (): Promise<void> => {
    if (!idToken) return;
    const res = await fetchJson<{ addresses: AddressDto[] }>("/api/account/addresses", { token: idToken });
    setAddresses(res.addresses);
  }, [idToken]);

  useEffect(() => {
    if (!idToken) return;
    let cancelled = false;
    setAddresses(null);
    setLoadError(null);
    fetchJson<{ addresses: AddressDto[] }>("/api/account/addresses", { token: idToken })
      .then((res) => {
        if (!cancelled) setAddresses(res.addresses);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load your addresses.");
      });
    return () => {
      cancelled = true;
    };
  }, [idToken, attempt]);

  async function handleCreate(input: AddressInput): Promise<void> {
    await fetchJson<{ address: AddressDto }>("/api/account/addresses", {
      method: "POST",
      token: idToken,
      body: JSON.stringify(input),
    });
    await reload();
    setActionError(null);
    setMode({ kind: "closed" });
  }

  async function handleUpdate(id: string, input: AddressInput): Promise<void> {
    await fetchJson<{ address: AddressDto }>(`/api/account/addresses/${id}`, {
      method: "PATCH",
      token: idToken,
      body: JSON.stringify(input),
    });
    await reload();
    setActionError(null);
    setMode({ kind: "closed" });
  }

  async function handleDelete(address: AddressDto) {
    if (!window.confirm("Delete this address? This cannot be undone.")) return;
    setBusyId(address.id);
    setActionError(null);
    try {
      await fetchJson<{ ok: boolean }>(`/api/account/addresses/${address.id}`, {
        method: "DELETE",
        token: idToken,
      });
      await reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Could not delete this address.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSetDefault(address: AddressDto) {
    setBusyId(address.id);
    setActionError(null);
    try {
      await fetchJson<{ address: AddressDto }>(`/api/account/addresses/${address.id}`, {
        method: "PATCH",
        token: idToken,
        body: JSON.stringify({ isDefault: true }),
      });
      await reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Could not update the default address.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="addresses-heading" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="addresses-heading" className="text-lg font-semibold">
          Saved addresses
        </h2>
        {addresses !== null && mode.kind === "closed" && (
          <button type="button" onClick={() => setMode({ kind: "add" })} className={primaryButtonClass}>
            Add address
          </button>
        )}
      </div>

      {actionError !== null && (
        <p role="alert" className={`mt-4 ${errorBoxClass}`}>
          {actionError}
        </p>
      )}

      {loadError !== null ? (
        <div className="mt-4 space-y-3">
          <p role="alert" className={errorBoxClass}>
            {loadError}
          </p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className={secondaryButtonClass}>
            Retry
          </button>
        </div>
      ) : addresses === null ? (
        <p className="mt-4 text-sm text-muted" role="status">
          Loading your addresses…
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {mode.kind === "add" && (
            <AddressForm initial={null} onSubmit={handleCreate} onCancel={() => setMode({ kind: "closed" })} />
          )}
          {addresses.length === 0 && mode.kind !== "add" && (
            <div className="rounded-lg border border-line bg-white p-8 text-center">
              <p className="text-muted">You have no saved addresses yet.</p>
            </div>
          )}
          {addresses.length > 0 && (
            <ul className="space-y-3">
              {addresses.map((address) => {
                const editing = mode.kind === "edit" && mode.id === address.id;
                if (editing) {
                  return (
                    <li key={address.id}>
                      <AddressForm
                        initial={address}
                        onSubmit={(input) => handleUpdate(address.id, input)}
                        onCancel={() => setMode({ kind: "closed" })}
                      />
                    </li>
                  );
                }
                const busy = busyId === address.id;
                return (
                  <li key={address.id} className="rounded-lg border border-line bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{address.label ?? address.fullName}</p>
                      {address.isDefault && (
                        <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-white">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm">{address.fullName}</p>
                    <p className="break-words text-sm text-muted">
                      {address.addressLine}, {address.city}
                      {address.postalCode !== null ? ` ${address.postalCode}` : ""}
                    </p>
                    <p className="text-sm text-muted">{address.phone}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy || mode.kind !== "closed"}
                        onClick={() => setMode({ kind: "edit", id: address.id })}
                        className={secondaryButtonClass}
                      >
                        Edit
                      </button>
                      {!address.isDefault && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetDefault(address)}
                          className={secondaryButtonClass}
                        >
                          Set as default
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(address)}
                        className={secondaryButtonClass}
                      >
                        {busy ? "Working…" : "Delete"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
