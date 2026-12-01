import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const address = {
    count: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  };
  const user = { findUnique: vi.fn(), update: vi.fn() };
  const client = {
    address,
    user,
    $transaction: vi.fn(),
  };
  return { address, user, client };
});

vi.mock("@/lib/prisma", () => ({ prisma: mocks.client }));

import {
  AccountConflictError,
  AccountNotFoundError,
  createAddress,
  deleteAddress,
  updateAddress,
} from "../account.server";

const input = {
  fullName: "Jane Doe",
  phone: "+90 555 000 00 00",
  addressLine: "1 Studio Street",
  city: "Istanbul",
};

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "a1",
    userId: "u1",
    label: null,
    fullName: "Jane Doe",
    phone: "+90 555 000 00 00",
    addressLine: "1 Studio Street",
    city: "Istanbul",
    postalCode: null,
    isDefault: false,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.client.$transaction.mockImplementation(async (cb: (tx: typeof mocks.client) => unknown) => cb(mocks.client));
});

describe("createAddress", () => {
  it("makes the first address the default", async () => {
    mocks.address.count.mockResolvedValue(0);
    mocks.address.create.mockImplementation(async (args: { data: Record<string, unknown> }) => row(args.data));
    const dto = await createAddress("u1", input);
    expect(mocks.address.create.mock.calls[0]?.[0]).toMatchObject({ data: { isDefault: true, userId: "u1" } });
    expect(dto.isDefault).toBe(true);
  });

  it("rejects the 11th address with a conflict", async () => {
    mocks.address.count.mockResolvedValue(10);
    await expect(createAddress("u1", input)).rejects.toBeInstanceOf(AccountConflictError);
    expect(mocks.address.create).not.toHaveBeenCalled();
  });

  it("unsets other defaults when isDefault is true", async () => {
    mocks.address.count.mockResolvedValue(2);
    mocks.address.create.mockResolvedValue(row({ isDefault: true }));
    await createAddress("u1", { ...input, isDefault: true });
    expect(mocks.address.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", isDefault: true },
      data: { isDefault: false },
    });
  });
});

describe("updateAddress", () => {
  it("throws not found for another user's address", async () => {
    mocks.address.findFirst.mockResolvedValue(null);
    await expect(updateAddress("u2", "a1", { city: "Ankara" })).rejects.toBeInstanceOf(AccountNotFoundError);
    expect(mocks.address.findFirst).toHaveBeenCalledWith({ where: { id: "a1", userId: "u2" } });
    expect(mocks.address.update).not.toHaveBeenCalled();
  });

  it("does not unset the current default", async () => {
    mocks.address.findFirst.mockResolvedValue(row({ isDefault: true }));
    mocks.address.update.mockResolvedValue(row({ isDefault: true }));
    await updateAddress("u1", "a1", { isDefault: false });
    const arg = mocks.address.update.mock.calls[0]?.[0];
    expect(arg.data).not.toHaveProperty("isDefault");
  });
});

describe("deleteAddress", () => {
  it("throws not found for another user's address", async () => {
    mocks.address.findFirst.mockResolvedValue(null);
    await expect(deleteAddress("u2", "a1")).rejects.toBeInstanceOf(AccountNotFoundError);
    expect(mocks.address.delete).not.toHaveBeenCalled();
  });

  it("promotes the most recent remaining address when deleting the default", async () => {
    mocks.address.findFirst
      .mockResolvedValueOnce(row({ id: "a1", isDefault: true }))
      .mockResolvedValueOnce(row({ id: "a2" }));
    await deleteAddress("u1", "a1");
    expect(mocks.address.delete).toHaveBeenCalledWith({ where: { id: "a1" } });
    expect(mocks.address.update).toHaveBeenCalledWith({ where: { id: "a2" }, data: { isDefault: true } });
  });
});
