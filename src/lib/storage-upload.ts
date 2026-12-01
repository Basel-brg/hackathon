import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase-client";
import { removeStudioBackgroundFile } from "@/lib/remove-background";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function sanitizeFileName(rawName: string): string {
  const baseName = rawName.split(/[/\\]/).pop() ?? "";
  const cleaned = baseName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return cleaned.length > 0 ? cleaned : "upload";
}

function validateFileSize(file: File): void {
  if (file.size <= 0) {
    throw new Error("File is empty.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File size must not exceed 5 MB.");
  }
}

function isImageMime(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith("image/");
}

function isDekontMime(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase();
  return isImageMime(normalized) || normalized === "application/pdf";
}

function sanitizeUid(firebaseUid: string): string {
  const trimmed = firebaseUid.trim();
  if (
    trimmed.length === 0 ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..")
  ) {
    throw new Error("Invalid Firebase user ID.");
  }
  return trimmed;
}

export interface CatalogUploadOptions {
  /** Automatically strips studio backgrounds into a transparent PNG (default: true). */
  removeBackground?: boolean;
}

export async function uploadCatalogImage(
  file: File,
  options: CatalogUploadOptions = {},
): Promise<string> {
  validateFileSize(file);
  if (!isImageMime(file.type)) {
    throw new Error("Catalog images must be an image/* MIME type.");
  }

  let fileToUpload = file;
  if (options.removeBackground !== false) {
    try {
      const processed = await removeStudioBackgroundFile(file);
      if (processed.size > 0 && processed.size <= MAX_UPLOAD_BYTES) {
        fileToUpload = processed;
      }
    } catch (err) {
      console.warn("Auto background removal failed; uploading original image:", err);
    }
  }

  const safeName = sanitizeFileName(fileToUpload.name);
  const path = `public/catalog/${Date.now()}-${safeName}`;
  const storageRef = ref(getFirebaseStorage(), path);
  const snapshot = await uploadBytes(storageRef, fileToUpload, {
    contentType: fileToUpload.type,
  });

  return getDownloadURL(snapshot.ref);
}

export async function uploadDekontFile(
  file: File,
  firebaseUid: string,
): Promise<string> {
  validateFileSize(file);
  if (!isDekontMime(file.type)) {
    throw new Error("Dekont file must be an image/* or application/pdf.");
  }

  const safeUid = sanitizeUid(firebaseUid);
  const safeName = sanitizeFileName(file.name);
  const path = `private/dekonts/${safeUid}/${Date.now()}-${safeName}`;
  const storageRef = ref(getFirebaseStorage(), path);
  const snapshot = await uploadBytes(storageRef, file, {
    contentType: file.type,
  });

  return getDownloadURL(snapshot.ref);
}
