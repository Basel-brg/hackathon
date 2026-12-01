import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: vi.fn(),
}));

import { resolveRoleForEmail, validateUploadFile } from "../auth.server";

describe("resolveRoleForEmail", () => {
  it("grants ADMIN to matching emails case-insensitively and trimmed", () => {
    expect(resolveRoleForEmail("Lead@Team.com", ["lead@team.com"])).toBe("ADMIN");
    expect(resolveRoleForEmail("  lead@team.com  ", ["  LEAD@TEAM.COM "])).toBe("ADMIN");
  });

  it("grants CUSTOMER when email is not in adminEmails", () => {
    expect(resolveRoleForEmail("buyer@team.com", ["lead@team.com"])).toBe("CUSTOMER");
    expect(resolveRoleForEmail("", ["lead@team.com"])).toBe("CUSTOMER");
  });
});

describe("validateUploadFile", () => {
  it("accepts PDF <= 5MB for dekont", () => {
    expect(() =>
      validateUploadFile({ type: "application/pdf", size: 1024 * 1024 }, "dekont"),
    ).not.toThrow();
    expect(() =>
      validateUploadFile({ type: "application/pdf", size: 5 * 1024 * 1024 }, "dekont"),
    ).not.toThrow();
  });

  it("accepts images <= 5MB for catalog and dekont", () => {
    expect(() =>
      validateUploadFile({ type: "image/jpeg", size: 2 * 1024 * 1024 }, "catalog"),
    ).not.toThrow();
    expect(() =>
      validateUploadFile({ type: "image/png", size: 2 * 1024 * 1024 }, "dekont"),
    ).not.toThrow();
  });

  it("rejects .exe or unsupported mime types", () => {
    expect(() =>
      validateUploadFile({ type: "application/x-msdownload", size: 500 }, "dekont"),
    ).toThrow();
    expect(() =>
      validateUploadFile({ type: "application/pdf", size: 500 }, "catalog"),
    ).toThrow();
  });

  it("rejects files larger than 5MB", () => {
    expect(() =>
      validateUploadFile({ type: "image/png", size: 6 * 1024 * 1024 }, "dekont"),
    ).toThrow();
    expect(() =>
      validateUploadFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 }, "catalog"),
    ).toThrow();
  });
});
