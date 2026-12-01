import { describe, expect, it } from "vitest";
import { addressInputSchema, addressPatchSchema, profilePatchSchema } from "../account.schemas";

const validAddress = {
  fullName: "Layla Haddad",
  phone: "+90 555 123 45 67",
  addressLine: "Moda Cd. No: 12 D: 4, Kadıköy",
  city: "Istanbul",
};

describe("addressInputSchema", () => {
  it("accepts a minimal valid address and trims fields", () => {
    const parsed = addressInputSchema.safeParse({ ...validAddress, fullName: "  Layla Haddad  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.fullName).toBe("Layla Haddad");
    }
  });

  it("accepts optional label, postalCode and isDefault", () => {
    const parsed = addressInputSchema.safeParse({
      ...validAddress,
      label: "Home",
      postalCode: "34710",
      isDefault: true,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown fields (strict) such as userId", () => {
    expect(addressInputSchema.safeParse({ ...validAddress, userId: "someone-else" }).success).toBe(false);
  });

  it("rejects invalid phone numbers and too-short address lines", () => {
    expect(addressInputSchema.safeParse({ ...validAddress, phone: "call me" }).success).toBe(false);
    expect(addressInputSchema.safeParse({ ...validAddress, addressLine: "abc" }).success).toBe(false);
  });

  it("rejects a missing city", () => {
    const { city: _city, ...rest } = validAddress;
    expect(addressInputSchema.safeParse(rest).success).toBe(false);
  });
});

describe("addressPatchSchema", () => {
  it("accepts partial updates", () => {
    expect(addressPatchSchema.safeParse({ city: "Ankara" }).success).toBe(true);
    expect(addressPatchSchema.safeParse({ isDefault: true }).success).toBe(true);
  });

  it("rejects an empty patch", () => {
    expect(addressPatchSchema.safeParse({}).success).toBe(false);
  });
});

describe("profilePatchSchema", () => {
  it("accepts a name and phone", () => {
    expect(profilePatchSchema.safeParse({ name: "Layla", phone: "05551234567" }).success).toBe(true);
  });

  it("allows clearing the phone with null", () => {
    expect(profilePatchSchema.safeParse({ phone: null }).success).toBe(true);
  });

  it("rejects email or role changes", () => {
    expect(profilePatchSchema.safeParse({ email: "x@y.com" }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ role: "ADMIN" }).success).toBe(false);
  });

  it("rejects an empty patch", () => {
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
  });
});
