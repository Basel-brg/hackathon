import { Category, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const STORAGE_BUCKET =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "slayy-store.firebasestorage.app";

/** Public Firebase Storage URL for seed images uploaded under public/catalog/slayy/. */
function storageImage(relativePath: string): string {
  const objectPath = `public/catalog/slayy/${relativePath}`;
  return `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(objectPath)}?alt=media`;
}

interface SeedVariant {
  size: string;
  stock: number;
}

interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  category: Category;
  priceCents: number;
  imageUrl: string;
  secondaryImageUrls: string[];
  variants: SeedVariant[];
}

interface SeedLookItem {
  productSlug: string;
  pinX: number;
  pinY: number;
  sortOrder: number;
}

interface SeedLook {
  slug: string;
  title: string;
  subtitle: string;
  modelImageUrl: string;
  bundleDiscountPct: number;
  sortOrder: number;
  items: SeedLookItem[];
}

const CLOTHING_SIZES: SeedVariant[] = [
  { size: "S", stock: 5 },
  { size: "M", stock: 8 },
  { size: "L", stock: 6 },
  { size: "XL", stock: 4 },
];

const SNEAKER_SIZES: SeedVariant[] = [
  { size: "40", stock: 4 },
  { size: "41", stock: 6 },
  { size: "42", stock: 7 },
  { size: "43", stock: 5 },
  { size: "44", stock: 3 },
];

const SEED_PRODUCTS: readonly SeedProduct[] = [
  // Hoodies & Jackets (7 pieces riding on the Hanging Rail)
  {
    slug: "slayy-hoodie-01",
    name: "Studio Fleece Hoodie — 01",
    description: "Heavyweight 480gsm brushed cotton fleece hoodie with drop shoulders and clean studio silhouette.",
    category: Category.HOODIE,
    priceCents: 18500,
    imageUrl: storageImage("hoodies/hoodie1.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-hoodie-03",
    name: "Archive Zip Hoodie — 03",
    description: "Structured heavyweight studio layer finished with tonal hardware and relaxed drape.",
    category: Category.HOODIE,
    priceCents: 19500,
    imageUrl: storageImage("hoodies/hoodie3.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-hoodie-04",
    name: "Monochrome Oversized Hoodie — 04",
    description: "Boxy double-lined hood silhouette in garment-washed cotton jersey.",
    category: Category.HOODIE,
    priceCents: 19000,
    imageUrl: storageImage("hoodies/hoodie4.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-hoodie-05",
    name: "Concrete Pullover Hoodie — 05",
    description: "Soft-touch studio pullover tailored for effortless everyday layering.",
    category: Category.HOODIE,
    priceCents: 17500,
    imageUrl: storageImage("hoodies/hoodie5.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-hoodie-07",
    name: "Essential Knit Crew — 07",
    description: "Refined heavyweight knit silhouette with clean ribbed cuffs and studio fit.",
    category: Category.HOODIE,
    priceCents: 18000,
    imageUrl: storageImage("hoodies/hoodie7.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-jacket-02",
    name: "Studio Work Jacket — 02",
    description: "Minimalist structured outerwear cut in matte twill for crisp layered looks.",
    category: Category.HOODIE,
    priceCents: 24500,
    imageUrl: storageImage("jaket/jaket2.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-jacket-03",
    name: "Cropped Atelier Jacket — 03",
    description: "Clean-line studio jacket crafted for balanced proportions over wide trousers.",
    category: Category.HOODIE,
    priceCents: 25500,
    imageUrl: storageImage("jaket/jaket3.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },

  // T-Shirts (3 pieces riding on the Hanging Rail)
  {
    slug: "slayy-tee-02",
    name: "Boxy Studio Tee — 02",
    description: "260gsm combed cotton tee with structured neckline and relaxed boxy fit.",
    category: Category.TEE,
    priceCents: 7900,
    imageUrl: storageImage("tees/tee2.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-tee-06",
    name: "Waffle Henley Studio Tee — 06",
    description: "Textured waffle-knit henley cut in washed charcoal with tonal placket buttons.",
    category: Category.TEE,
    priceCents: 8900,
    imageUrl: storageImage("tees/tee6.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-tee-07",
    name: "Essential Heavyweight Tee — 07",
    description: "Clean studio staple jersey tee designed to sit cleanly beneath outerwear.",
    category: Category.TEE,
    priceCents: 7500,
    imageUrl: storageImage("tees/tee7.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },

  // Pants (7 pieces riding on the Hanging Rail)
  {
    slug: "slayy-pant-01",
    name: "Wide Tailored Trouser — 01",
    description: "Full-length studio trouser with clean front drape and relaxed leg opening.",
    category: Category.PANTS,
    priceCents: 15500,
    imageUrl: storageImage("pants/pant1.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-02",
    name: "Relaxed Studio Denim — 02",
    description: "14oz washed denim in a loose straight cut built to stack cleanly over sneakers.",
    category: Category.PANTS,
    priceCents: 16500,
    imageUrl: storageImage("pants/pant2.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-03",
    name: "Pleated Atelier Pant — 03",
    description: "Soft-drape pleated trouser tailored for monochrome everyday styling.",
    category: Category.PANTS,
    priceCents: 16000,
    imageUrl: storageImage("pants/pant3.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-04",
    name: "Cargo Utility Trouser — 04",
    description: "Structured cotton twill pant with clean architectural pockets.",
    category: Category.PANTS,
    priceCents: 17000,
    imageUrl: storageImage("pants/pant4.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-05",
    name: "Straight Raw Denim — 05",
    description: "Classic straight-cut studio denim finished with minimal hardware.",
    category: Category.PANTS,
    priceCents: 15900,
    imageUrl: storageImage("pants/pant5.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-06",
    name: "Lounge Wide Sweats — 06",
    description: "Heavyweight brushed fleece wide-leg trouser with clean studio hem.",
    category: Category.PANTS,
    priceCents: 13500,
    imageUrl: storageImage("pants/pant6.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },
  {
    slug: "slayy-pant-07",
    name: "Baggy Concrete Denim — 07",
    description: "Oversized washed denim silhouette with effortless drape.",
    category: Category.PANTS,
    priceCents: 16900,
    imageUrl: storageImage("pants/pant7.png"),
    secondaryImageUrls: [],
    variants: CLOTHING_SIZES,
  },

  // Sneakers (4 pieces on the Floating Sneaker Stage)
  {
    slug: "slayy-sneaker-01",
    name: "SLAYY Court Low — 01",
    description: "Sculpted leather low-top sneaker with tonal suede overlays and cushioned cup sole.",
    category: Category.SNEAKER,
    priceCents: 18900,
    imageUrl: storageImage("sneakers/sneaker1.png"),
    secondaryImageUrls: [],
    variants: SNEAKER_SIZES,
  },
  {
    slug: "slayy-sneaker-02",
    name: "SLAYY Retro Runner — 02",
    description: "Layered mesh and nubuck runner engineered for all-day street comfort.",
    category: Category.SNEAKER,
    priceCents: 19900,
    imageUrl: storageImage("sneakers/sneaker2.png"),
    secondaryImageUrls: [],
    variants: SNEAKER_SIZES,
  },
  {
    slug: "slayy-sneaker-03",
    name: "SLAYY Archive Trainer — 03",
    description: "Minimalist studio trainer with contrast outsole and soft calfskin lining.",
    category: Category.SNEAKER,
    priceCents: 20500,
    imageUrl: storageImage("sneakers/sneaker3.png"),
    secondaryImageUrls: [],
    variants: SNEAKER_SIZES,
  },
  {
    slug: "slayy-sneaker-04",
    name: "SLAYY Horizon Mid — 04",
    description: "Architectural mid-profile sneaker crafted with matte panels and clean stitching.",
    category: Category.SNEAKER,
    priceCents: 21500,
    imageUrl: storageImage("sneakers/sneaker4.png"),
    secondaryImageUrls: [],
    variants: SNEAKER_SIZES,
  },
];

const SEED_LOOKS: readonly SeedLook[] = [
  {
    slug: "look-01-studio-day",
    title: "01 · Studio Day",
    subtitle: "Heavyweight fleece paired with wide studio trousers and Court Low.",
    modelImageUrl: storageImage("looks/look1.png"),
    bundleDiscountPct: 10,
    sortOrder: 1,
    items: [
      { productSlug: "slayy-hoodie-01", pinX: 50, pinY: 34, sortOrder: 1 },
      { productSlug: "slayy-pant-01", pinX: 50, pinY: 64, sortOrder: 2 },
      { productSlug: "slayy-sneaker-01", pinX: 52, pinY: 92, sortOrder: 3 },
    ],
  },
  {
    slug: "look-02-workwear-drift",
    title: "02 · Workwear Drift",
    subtitle: "Structured work jacket layered over our boxy tee and relaxed denim.",
    modelImageUrl: storageImage("looks/look2.png"),
    bundleDiscountPct: 10,
    sortOrder: 2,
    items: [
      { productSlug: "slayy-jacket-02", pinX: 46, pinY: 33, sortOrder: 1 },
      { productSlug: "slayy-tee-02", pinX: 54, pinY: 43, sortOrder: 2 },
      { productSlug: "slayy-pant-02", pinX: 50, pinY: 65, sortOrder: 3 },
      { productSlug: "slayy-sneaker-02", pinX: 52, pinY: 92, sortOrder: 4 },
    ],
  },
  {
    slug: "look-03-atelier-layer",
    title: "03 · Atelier Layer",
    subtitle: "Cropped outerwear over archive zip fleece and pleated trousers.",
    modelImageUrl: storageImage("looks/look3.png"),
    bundleDiscountPct: 10,
    sortOrder: 3,
    items: [
      { productSlug: "slayy-jacket-03", pinX: 46, pinY: 33, sortOrder: 1 },
      { productSlug: "slayy-hoodie-03", pinX: 55, pinY: 43, sortOrder: 2 },
      { productSlug: "slayy-pant-03", pinX: 50, pinY: 65, sortOrder: 3 },
      { productSlug: "slayy-sneaker-03", pinX: 52, pinY: 92, sortOrder: 4 },
    ],
  },
  {
    slug: "look-04-monochrome-core",
    title: "04 · Monochrome Core",
    subtitle: "Oversized washed hoodie balanced with cargo utility trousers.",
    modelImageUrl: storageImage("looks/look4.png"),
    bundleDiscountPct: 10,
    sortOrder: 4,
    items: [
      { productSlug: "slayy-hoodie-04", pinX: 50, pinY: 34, sortOrder: 1 },
      { productSlug: "slayy-pant-04", pinX: 50, pinY: 65, sortOrder: 2 },
      { productSlug: "slayy-sneaker-04", pinX: 52, pinY: 92, sortOrder: 3 },
    ],
  },
  {
    slug: "look-05-concrete-minimal",
    title: "05 · Concrete Minimal",
    subtitle: "Clean pullover proportions paired with straight raw denim.",
    modelImageUrl: storageImage("looks/look5.png"),
    bundleDiscountPct: 10,
    sortOrder: 5,
    items: [
      { productSlug: "slayy-hoodie-05", pinX: 50, pinY: 34, sortOrder: 1 },
      { productSlug: "slayy-pant-05", pinX: 50, pinY: 65, sortOrder: 2 },
      { productSlug: "slayy-sneaker-01", pinX: 52, pinY: 92, sortOrder: 3 },
    ],
  },
  {
    slug: "look-06-relaxed-studio",
    title: "06 · Relaxed Studio",
    subtitle: "Waffle henley tee styled with heavyweight lounge wide sweats.",
    modelImageUrl: storageImage("looks/look6.png"),
    bundleDiscountPct: 10,
    sortOrder: 6,
    items: [
      { productSlug: "slayy-tee-06", pinX: 50, pinY: 36, sortOrder: 1 },
      { productSlug: "slayy-pant-06", pinX: 50, pinY: 65, sortOrder: 2 },
      { productSlug: "slayy-sneaker-02", pinX: 52, pinY: 92, sortOrder: 3 },
    ],
  },
  {
    slug: "look-07-archive-knit",
    title: "07 · Archive Knit",
    subtitle: "Heavy knit crew layered over essential tee and baggy concrete denim.",
    modelImageUrl: storageImage("looks/look7.png"),
    bundleDiscountPct: 10,
    sortOrder: 7,
    items: [
      { productSlug: "slayy-hoodie-07", pinX: 47, pinY: 33, sortOrder: 1 },
      { productSlug: "slayy-tee-07", pinX: 55, pinY: 43, sortOrder: 2 },
      { productSlug: "slayy-pant-07", pinX: 50, pinY: 66, sortOrder: 3 },
      { productSlug: "slayy-sneaker-03", pinX: 52, pinY: 92, sortOrder: 4 },
    ],
  },
];

async function main(): Promise<void> {
  const newProductSlugs = new Set(SEED_PRODUCTS.map((p) => p.slug));
  const newLookSlugs = new Set(SEED_LOOKS.map((l) => l.slug));

  // Deactivate old Unsplash placeholder looks/products so only real SLAYY studio items appear
  await prisma.look.updateMany({
    where: { slug: { notIn: Array.from(newLookSlugs) } },
    data: { isActive: false },
  });
  await prisma.product.updateMany({
    where: {
      slug: { notIn: Array.from(newProductSlugs) },
      imageUrl: { contains: "images.unsplash.com" },
    },
    data: { isActive: false },
  });
  // Also deactivate the earlier single test tee if it had the old slug
  await prisma.product.updateMany({
    where: { slug: "boxy-studio-tee-chalk" },
    data: { isActive: false },
  });

  const productIdBySlug = new Map<string, string>();

  for (const product of SEED_PRODUCTS) {
    const record = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        description: product.description,
        category: product.category,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        secondaryImageUrls: product.secondaryImageUrls,
        isActive: true,
      },
      create: {
        slug: product.slug,
        name: product.name,
        description: product.description,
        category: product.category,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        secondaryImageUrls: product.secondaryImageUrls,
        isActive: true,
      },
    });

    productIdBySlug.set(product.slug, record.id);

    for (const variant of product.variants) {
      await prisma.productVariant.upsert({
        where: {
          productId_size: {
            productId: record.id,
            size: variant.size,
          },
        },
        update: { stock: variant.stock },
        create: {
          productId: record.id,
          size: variant.size,
          stock: variant.stock,
        },
      });
    }
  }

  for (const look of SEED_LOOKS) {
    await prisma.$transaction(async (tx) => {
      const lookRecord = await tx.look.upsert({
        where: { slug: look.slug },
        update: {
          title: look.title,
          subtitle: look.subtitle,
          modelImageUrl: look.modelImageUrl,
          bundleDiscountPct: look.bundleDiscountPct,
          sortOrder: look.sortOrder,
          isActive: true,
        },
        create: {
          slug: look.slug,
          title: look.title,
          subtitle: look.subtitle,
          modelImageUrl: look.modelImageUrl,
          bundleDiscountPct: look.bundleDiscountPct,
          sortOrder: look.sortOrder,
          isActive: true,
        },
      });

      await tx.lookItem.deleteMany({ where: { lookId: lookRecord.id } });

      for (const item of look.items) {
        const productId = productIdBySlug.get(item.productSlug);
        if (!productId) {
          throw new Error(`Missing seeded product for slug: ${item.productSlug}`);
        }
        await tx.lookItem.create({
          data: {
            lookId: lookRecord.id,
            productId,
            pinX: item.pinX,
            pinY: item.pinY,
            sortOrder: item.sortOrder,
          },
        });
      }
    });
  }

  console.log(
    `Seeded SLAYY real studio catalog (${SEED_PRODUCTS.length} products, ${SEED_LOOKS.length} looks).`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
