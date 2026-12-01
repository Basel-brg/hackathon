import type { Address, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AddressDto, ProfileDto } from "./account.types";
import type { AddressInput, AddressPatch, ProfilePatch } from "./account.schemas";

export const MAX_ADDRESSES_PER_USER = 10;

export class AccountNotFoundError extends Error {
  readonly status = 404;
  constructor(message = "Not found") {
    super(message);
    this.name = "AccountNotFoundError";
  }
}

export class AccountConflictError extends Error {
  readonly status = 409;
  constructor(message = "Conflict") {
    super(message);
    this.name = "AccountConflictError";
  }
}

export function toAddressDto(address: Address): AddressDto {
  return {
    id: address.id,
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    addressLine: address.addressLine,
    city: address.city,
    postalCode: address.postalCode,
    isDefault: address.isDefault,
    createdAt: address.createdAt.toISOString(),
  };
}

export async function getProfile(userId: string): Promise<ProfileDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AccountNotFoundError("User not found");
  }
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<ProfileDto> {
  const data: Prisma.UserUpdateInput = {};
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.phone !== undefined) data.phone = patch.phone;
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) {
    throw new AccountNotFoundError("User not found");
  }
  const user = await prisma.user.update({ where: { id: userId }, data });
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function listAddresses(userId: string): Promise<AddressDto[]> {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toAddressDto);
}

export async function createAddress(userId: string, input: AddressInput): Promise<AddressDto> {
  const created = await prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES_PER_USER) {
      throw new AccountConflictError(`You can save up to ${MAX_ADDRESSES_PER_USER} addresses`);
    }
    const makeDefault = count === 0 || input.isDefault === true;
    if (makeDefault && count > 0) {
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId,
        label: input.label ?? null,
        fullName: input.fullName,
        phone: input.phone,
        addressLine: input.addressLine,
        city: input.city,
        postalCode: input.postalCode ?? null,
        isDefault: makeDefault,
      },
    });
  });
  return toAddressDto(created);
}

export async function updateAddress(userId: string, id: string, patch: AddressPatch): Promise<AddressDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new AccountNotFoundError("Address not found");
    }
    const data: Prisma.AddressUpdateInput = {};
    if (patch.label !== undefined) data.label = patch.label;
    if (patch.fullName !== undefined) data.fullName = patch.fullName;
    if (patch.phone !== undefined) data.phone = patch.phone;
    if (patch.addressLine !== undefined) data.addressLine = patch.addressLine;
    if (patch.city !== undefined) data.city = patch.city;
    if (patch.postalCode !== undefined) data.postalCode = patch.postalCode;
    if (patch.isDefault === true) {
      await tx.address.updateMany({
        where: { userId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
      data.isDefault = true;
    }
    // isDefault === false is ignored: a user with addresses always has one default.
    return tx.address.update({ where: { id }, data });
  });
  return toAddressDto(updated);
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new AccountNotFoundError("Address not found");
    }
    await tx.address.delete({ where: { id } });
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      if (next) {
        await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    }
  });
}
