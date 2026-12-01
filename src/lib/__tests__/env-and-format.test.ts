import { describe, expect, it } from "vitest";
import { validateEnvObject } from "@/lib/env";
import { formatPrice } from "@/lib/format";

describe("formatPrice", () => {
  it("formats whole dollar cents cleanly", () => {
    expect(formatPrice(19500)).toBe("$195.00");
  });

  it("formats fractional cents cleanly", () => {
    expect(formatPrice(34470)).toBe("$344.70");
  });
});

describe("validateEnvObject", () => {
  it("throws when required environment variables are missing", () => {
    expect(() => validateEnvObject({})).toThrow();
  });

  it("parses valid env object and normalizes adminEmails", () => {
    const env = validateEnvObject({
      DATABASE_URL: "postgresql://user:pass@localhost:5432/slayy",
      FIREBASE_PROJECT_ID: "slayy-prod",
      ADMIN_EMAILS: " Admin@Slayy.com, ,OPS@SLAYY.COM ",
    });

    expect(env.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/slayy");
    expect(env.FIREBASE_PROJECT_ID).toBe("slayy-prod");
    expect(env.adminEmails).toEqual(["admin@slayy.com", "ops@slayy.com"]);
  });
});
