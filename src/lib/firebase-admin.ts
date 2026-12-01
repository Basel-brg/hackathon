import {
  type App,
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from "firebase-admin/app";
import { type Auth, getAuth } from "firebase-admin/auth";
import { type Firestore, getFirestore } from "firebase-admin/firestore";

let cachedAdminApp: App | undefined;
let cachedAdminAuth: Auth | undefined;
let cachedAdminFirestore: Firestore | undefined;

function resolveProjectId(): string | undefined {
  const candidates = [
    process.env.FIREBASE_PROJECT_ID,
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    process.env.GOOGLE_CLOUD_PROJECT,
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed && trimmed.length > 0) {
      return trimmed;
    }
  }

  return undefined;
}

function getAdminApp(): App {
  if (cachedAdminApp) {
    return cachedAdminApp;
  }

  const existingApp = getApps()[0];
  if (existingApp) {
    cachedAdminApp = existingApp;
    return existingApp;
  }

  const projectId = resolveProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (
    clientEmail &&
    clientEmail.length > 0 &&
    rawPrivateKey &&
    rawPrivateKey.trim().length > 0
  ) {
    const privateKey = rawPrivateKey.replace(/\\n/g, "\n");
    cachedAdminApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      ...(projectId ? { projectId } : {}),
    });
    return cachedAdminApp;
  }

  cachedAdminApp = initializeApp({
    credential: applicationDefault(),
    ...(projectId ? { projectId } : {}),
  });
  return cachedAdminApp;
}

export function getAdminAuth(): Auth {
  if (!cachedAdminAuth) {
    cachedAdminAuth = getAuth(getAdminApp());
  }
  return cachedAdminAuth;
}

export function getAdminFirestore(): Firestore {
  if (!cachedAdminFirestore) {
    cachedAdminFirestore = getFirestore(getAdminApp());
  }
  return cachedAdminFirestore;
}
