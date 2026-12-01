import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, upsert, verifyIdToken, setCustomUserClaims } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  verifyIdToken: vi.fn(),
  setCustomUserClaims: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique, upsert } },
}));

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({ verifyIdToken, setCustomUserClaims }),
}));

vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ adminEmails: [] }),
}));

import { requireAuth } from "../auth.server";

const existingRow = {
  id: "u1",
  firebaseUid: "fb1",
  email: "shopper@example.com",
  role: "CUSTOMER",
};

function bearer(): Request {
  return new Request("http://localhost/api/auth/sync", {
    method: "POST",
    headers: { authorization: "Bearer test-token" },
  });
}

describe("requireAuth display name sync", () => {
  beforeEach(() => {
    findUnique.mockReset();
    upsert.mockReset();
    verifyIdToken.mockReset();
    setCustomUserClaims.mockReset();
  });

  it("fills a missing DB name from the token name (signup race)", async () => {
    verifyIdToken.mockResolvedValue({
      uid: "fb1",
      email: "shopper@example.com",
      name: "Lina",
      role: "CUSTOMER",
    });
    findUnique.mockResolvedValue({ ...existingRow, name: null });
    upsert.mockResolvedValue({ ...existingRow, name: "Lina" });

    const user = await requireAuth(bearer());

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(user.name).toBe("Lina");
  });

  it("keeps the fast path when the DB already has a name", async () => {
    verifyIdToken.mockResolvedValue({
      uid: "fb1",
      email: "shopper@example.com",
      name: "Token Name",
      role: "CUSTOMER",
    });
    findUnique.mockResolvedValue({ ...existingRow, name: "Edited Name" });

    const user = await requireAuth(bearer());

    expect(upsert).not.toHaveBeenCalled();
    expect(user.name).toBe("Edited Name");
  });
});
