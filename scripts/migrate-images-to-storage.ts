/**
 * Uploads every file under public/images/slayy to Firebase Storage
 * (public/catalog/slayy/...) and rewrites matching /images/slayy/... URLs
 * in the database to the Storage download URLs.
 *
 * Usage:
 *   npx tsx scripts/migrate-images-to-storage.ts            # dry run (no writes)
 *   npx tsx scripts/migrate-images-to-storage.ts --upload   # upload files only
 *   npx tsx scripts/migrate-images-to-storage.ts --upload --apply-db
 *
 * Auth: Google Application Default Credentials (gcloud auth application-default login).
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { PrismaClient } from "@prisma/client";

const LOCAL_ROOT = path.join(process.cwd(), "public", "images", "slayy");
const LOCAL_URL_PREFIX = "/images/slayy/";
const STORAGE_PREFIX = "public/catalog/slayy/";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export function storageDownloadUrl(bucket: string, objectPath: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(objectPath)}?alt=media`;
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listFiles(full);
      return entry.isFile() && !entry.name.startsWith(".") ? [full] : [];
    }),
  );
  return nested.flat();
}

function rewrite(url: string, mapping: ReadonlyMap<string, string>): string {
  return mapping.get(url) ?? url;
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const doUpload = args.has("--upload");
  const applyDb = args.has("--apply-db");

  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ?? "";
  if (bucketName.length === 0) {
    throw new Error("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is not set");
  }
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

  const files = await listFiles(LOCAL_ROOT);
  const mapping = new Map<string, string>();

  const app = initializeApp({
    credential: applicationDefault(),
    storageBucket: bucketName,
    ...(projectId ? { projectId } : {}),
  });
  const bucket = getStorage(app).bucket();

  for (const file of files) {
    const relative = path.relative(LOCAL_ROOT, file).split(path.sep).join("/");
    const objectPath = `${STORAGE_PREFIX}${relative}`;
    const contentType = CONTENT_TYPES[path.extname(file).toLowerCase()];
    if (contentType === undefined) {
      console.warn(`skip (unsupported type): ${relative}`);
      continue;
    }
    mapping.set(`${LOCAL_URL_PREFIX}${relative}`, storageDownloadUrl(bucketName, objectPath));

    if (doUpload) {
      const data = await readFile(file);
      await bucket.file(objectPath).save(data, {
        contentType,
        metadata: { cacheControl: "public, max-age=31536000, immutable" },
        resumable: false,
      });
      console.log(`uploaded ${objectPath} (${Math.round(data.length / 1024)} KB)`);
    } else {
      console.log(`would upload ${objectPath}`);
    }
  }

  const prisma = new PrismaClient();
  try {
    const products = await prisma.product.findMany({
      select: { id: true, slug: true, imageUrl: true, secondaryImageUrls: true },
    });
    const looks = await prisma.look.findMany({ select: { id: true, slug: true, modelImageUrl: true } });

    const productUpdates = products
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        imageUrl: rewrite(p.imageUrl, mapping),
        secondaryImageUrls: p.secondaryImageUrls.map((u) => rewrite(u, mapping)),
        changed:
          rewrite(p.imageUrl, mapping) !== p.imageUrl ||
          p.secondaryImageUrls.some((u) => rewrite(u, mapping) !== u),
      }))
      .filter((p) => p.changed);
    const lookUpdates = looks
      .map((l) => ({ id: l.id, slug: l.slug, modelImageUrl: rewrite(l.modelImageUrl, mapping) }))
      .filter((l, i) => l.modelImageUrl !== looks[i]?.modelImageUrl);

    const unmatched = [
      ...products.flatMap((p) => [p.imageUrl, ...p.secondaryImageUrls]),
      ...looks.map((l) => l.modelImageUrl),
    ].filter((u) => u.startsWith(LOCAL_URL_PREFIX) && !mapping.has(u));

    console.log(`\nDB: ${productUpdates.length} products and ${lookUpdates.length} looks to rewrite`);
    if (unmatched.length > 0) {
      console.warn(`WARNING: ${unmatched.length} local URLs have no file:`, unmatched);
    }

    if (!applyDb) {
      console.log("Dry run for DB (pass --apply-db to write).");
      return;
    }
    if (!doUpload) {
      throw new Error("--apply-db requires --upload so the new URLs exist");
    }

    await prisma.$transaction([
      ...productUpdates.map((p) =>
        prisma.product.update({
          where: { id: p.id },
          data: { imageUrl: p.imageUrl, secondaryImageUrls: p.secondaryImageUrls },
        }),
      ),
      ...lookUpdates.map((l) =>
        prisma.look.update({ where: { id: l.id }, data: { modelImageUrl: l.modelImageUrl } }),
      ),
    ]);
    console.log("DB updated.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
