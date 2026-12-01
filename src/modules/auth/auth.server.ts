import { getServerEnv } from "@/lib/env";
import { getAdminAuth } from "@/lib/firebase-admin";
import { prisma } from "@/lib/prisma";
import type { AppUser, Role } from "./auth.types";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export function resolveRoleForEmail(
  email: string,
  adminEmails: readonly string[],
): Role {
  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0) {
    return "CUSTOMER";
  }
  const isAdmin = adminEmails.some(
    (entry) => entry.trim().toLowerCase() === normalized,
  );
  return isAdmin ? "ADMIN" : "CUSTOMER";
}

export function validateUploadFile(
  file: { type: string; size: number },
  kind: "catalog" | "dekont",
): void {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error("File cannot be empty.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 5MB maximum upload size.");
  }

  const normalizedType = file.type.trim().toLowerCase();
  const isImage = normalizedType.startsWith("image/");

  if (kind === "catalog") {
    if (!isImage) {
      throw new Error("Catalog uploads must be an image file.");
    }
    return;
  }

  if (!isImage && normalizedType !== "application/pdf") {
    throw new Error("Dekont uploads must be an image or PDF file.");
  }
}

function toRole(value: string): Role {
  return value === "ADMIN" ? "ADMIN" : "CUSTOMER";
}

function toAppUser(record: {
  id: string;
  firebaseUid: string;
  email: string;
  name: string | null;
  role: string;
}): AppUser {
  return {
    id: record.id,
    firebaseUid: record.firebaseUid,
    email: record.email,
    name: record.name,
    role: toRole(record.role),
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

function readTokenRoleClaim(decoded: Record<string, unknown>): Role | null {
  const claim = decoded.role;
  if (claim === "ADMIN" || claim === "CUSTOMER") {
    return claim;
  }
  return null;
}

export async function syncFirebaseUser(
  decoded: { uid: string; email?: string; name?: string },
  adminEmails: readonly string[],
): Promise<AppUser> {
  const rawEmail = decoded.email?.trim() ?? "";
  if (rawEmail.length === 0) {
    throw new AuthError(401, "Authenticated account must include an email address");
  }

  const email = rawEmail.toLowerCase();
  const role = resolveRoleForEmail(email, adminEmails);
  const trimmedName = decoded.name?.trim() ?? "";
  const name = trimmedName.length > 0 ? trimmedName : null;

  const user = await prisma.user.upsert({
    where: { firebaseUid: decoded.uid },
    update: {
      email,
      role,
      ...(name !== null ? { name } : {}),
    },
    create: {
      firebaseUid: decoded.uid,
      email,
      name,
      role,
    },
  });

  const resolvedRole = toRole(user.role);

  try {
    await getAdminAuth().setCustomUserClaims(decoded.uid, { role: resolvedRole });
  } catch (err) {
    console.warn("Failed to sync Firebase custom claims:", err);
  }

  return toAppUser(user);
}

export async function requireAuth(req: Request): Promise<AppUser> {
  const token = extractBearerToken(req);
  if (!token) {
    throw new AuthError(401, "Missing authorization token");
  }

  let verified: {
    uid: string;
    email?: string;
    name?: unknown;
    [key: string]: unknown;
  };
  try {
    verified = await getAdminAuth().verifyIdToken(token, true);
  } catch {
    throw new AuthError(401, "Invalid or expired authorization token");
  }

  const { adminEmails } = getServerEnv();
  const email = typeof verified.email === "string" ? verified.email : undefined;
  const name = typeof verified.name === "string" ? verified.name : undefined;

  const existing = await prisma.user.findUnique({
    where: { firebaseUid: verified.uid },
  });

  if (existing) {
    const existingRole = toRole(existing.role);
    const expectedRole = email ? resolveRoleForEmail(email, adminEmails) : existingRole;
    const tokenRole = readTokenRoleClaim(verified);
    // During email signup, onAuthStateChanged syncs before updateProfile sets the
    // display name, so the row is created with name = null. Backfill it once the
    // token carries a name; never overwrite a name that already exists in the DB.
    const needsNameBackfill =
      existing.name === null && name !== undefined && name.trim().length > 0;

    if (existingRole === expectedRole && tokenRole === existingRole && !needsNameBackfill) {
      return toAppUser(existing);
    }
  }

  return syncFirebaseUser(
    {
      uid: verified.uid,
      email,
      name,
    },
    adminEmails,
  );
}

export async function requireAdmin(req: Request): Promise<AppUser> {
  const user = await requireAuth(req);
  if (user.role !== "ADMIN") {
    throw new AuthError(403, "Admin access required");
  }
  return user;
}
