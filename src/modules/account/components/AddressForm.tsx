"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { addressInputSchema } from "../account.schemas";
import type { AddressInput } from "../account.schemas";
import type { AddressDto } from "../account.types";
import { errorBoxClass, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "./styles";

interface AddressFormProps {
  initial: AddressDto | null;
  onSubmit: (input: AddressInput) => Promise<void>;
  onCancel: () => void;
}

export function AddressForm({ initial, onSubmit, onCancel }: AddressFormProps) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [fullName, setFullName] = useState(initial?.fullName ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [addressLine, setAddressLine] = useState(initial?.addressLine ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode ?? "");
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const idPrefix = initial ? `addr-${initial.id}` : "addr-new";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = addressInputSchema.safeParse({
      label: label.trim(),
      fullName,
      phone,
      addressLine,
      city,
      postalCode: postalCode.trim(),
      isDefault,
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      const messages: Record<string, string> = {
        label: "Label must be 40 characters or fewer.",
        fullName: "Enter the recipient's full name.",
        phone: "Enter a valid phone number (7-20 digits, may include + - ( )).",
        addressLine: "Enter the street address (at least 5 characters).",
        city: "Enter the city.",
        postalCode: "Postal code must be 12 characters or fewer.",
      };
      setError((typeof field === "string" ? messages[field] : undefined) ?? "Please check the address details.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit(parsed.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save this address.");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-lg border border-ink bg-white p-5"
      noValidate
      aria-label={initial ? "Edit address" : "Add address"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-label`} className={labelClass}>
            Label (optional)
          </label>
          <input
            id={`${idPrefix}-label`}
            type="text"
            placeholder="Home, Work…"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-name`} className={labelClass}>
            Full name
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-phone`} className={labelClass}>
            Phone
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-city`} className={labelClass}>
            City
          </label>
          <input
            id={`${idPrefix}-city`}
            type="text"
            autoComplete="address-level2"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-line`} className={labelClass}>
            Address
          </label>
          <input
            id={`${idPrefix}-line`}
            type="text"
            autoComplete="street-address"
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-postal`} className={labelClass}>
            Postal code (optional)
          </label>
          <input
            id={`${idPrefix}-postal`}
            type="text"
            autoComplete="postal-code"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="h-4 w-4 accent-ink"
        />
        Set as default address
      </label>

      {error !== null && (
        <p role="alert" className={errorBoxClass}>
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={primaryButtonClass}>
          {saving ? "Saving…" : initial ? "Save address" : "Add address"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={secondaryButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}
