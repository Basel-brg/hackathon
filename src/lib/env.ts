import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
  DATABASE_URL_UNPOOLED: z.string().trim().optional(),
  FIREBASE_PROJECT_ID: z.string().trim().min(1, "FIREBASE_PROJECT_ID is required"),
  FIREBASE_CLIENT_EMAIL: z.string().trim().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  ADMIN_EMAILS: z.string().default(""),
});

export interface ServerEnv {
  DATABASE_URL: string;
  DATABASE_URL_UNPOOLED?: string;
  FIREBASE_PROJECT_ID: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  ADMIN_EMAILS: string;
  adminEmails: string[];
}

export function validateEnvObject(raw: Record<string, string | undefined>): ServerEnv {
  const parsed = serverEnvSchema.parse(raw);
  const adminEmails = parsed.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0);

  return {
    ...parsed,
    adminEmails,
  };
}

export function getServerEnv(): ServerEnv {
  return validateEnvObject(process.env);
}
