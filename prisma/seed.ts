import { Category, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

const PRODUCTS: readonly SeedProduct[] = [
  {
    slug: "heavyweight-studio-hoodie-noir",
    name: "Heavyweight Studio Hoodie — Noir",
    description:
      "480gsm organic loopback cotton fleece with dropped shoulders, double-lined hood, and clean rib trim.",
    category: Category.HOODIE,
    priceCents: 14500,
    imageUrl:
      "https://images.unsplash.com/photo-1499971856191-1a420a42b498?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzU3fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "S", stock: 5 },
      { size: "M", stock: 8 },
      { size: "L", stock: 6 },
      { size: "XL", stock: 4 },
    ],
  },
  {
    slug: "relaxed-fleece-hoodie-chalk",
    name: "Relaxed Fleece Hoodie — Chalk",
    description:
      "Garment-washed heavyweight fleece in studio chalk with tonal flatlock seams and boxy drape.",
    category: Category.HOODIE,
    priceCents: 13500,
    imageUrl:
      "https://images.unsplash.com/photo-1688111421205-a0a85415b224?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzU4fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "S", stock: 4 },
      { size: "M", stock: 7 },
      { size: "L", stock: 5 },
      { size: "XL", stock: 3 },
    ],
  },
  {
    slug: "boxy-studio-tee-chalk",
    name: "Boxy Studio Tee — Chalk",
    description:
      "280gsm combed jersey with structured collar rib, slightly cropped body, and matte handfeel.",
    category: Category.TEE,
    priceCents: 6500,
    imageUrl:
      "https://images.unsplash.com/photo-1722310752951-4d459d28c678?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzYwfA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [
      "https://images.unsplash.com/photo-1581655353564-df123a1eb820?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzcyfA&ixlib=rb-4.1.0&q=80&w=1080",
    ],
    variants: [
      { size: "S", stock: 6 },
      { size: "M", stock: 8 },
      { size: "L", stock: 7 },
      { size: "XL", stock: 5 },
    ],
  },
  {
    slug: "essential-heavy-tee-obsidian",
    name: "Essential Heavy Tee — Obsidian",
    description:
      "Enzyme-washed dense jersey tee tailored with wide sleeves and zero-twist neckline.",
    category: Category.TEE,
    priceCents: 6000,
    imageUrl:
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzYxfA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "S", stock: 5 },
      { size: "M", stock: 8 },
      { size: "L", stock: 6 },
      { size: "XL", stock: 4 },
    ],
  },
  {
    slug: "wide-tailored-trouser-charcoal",
    name: "Wide Tailored Trouser — Charcoal",
    description:
      "Fluid wool-blend twill trouser featuring deep front pleats, concealed drawcord waist, and full-length fall.",
    category: Category.PANTS,
    priceCents: 16500,
    imageUrl:
      "https://images.unsplash.com/photo-1694447814836-c93ab70f7398?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzY0fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "S", stock: 4 },
      { size: "M", stock: 6 },
      { size: "L", stock: 5 },
      { size: "XL", stock: 3 },
    ],
  },
  {
    slug: "studio-pleat-pant-bone",
    name: "Studio Pleat Pant — Bone",
    description:
      "Relaxed straight-cut cotton canvas pant finished in muted bone with crisp pressed crease.",
    category: Category.PANTS,
    priceCents: 15500,
    imageUrl:
      "https://images.unsplash.com/photo-1784653192899-2008e52dc25d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzY1fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "S", stock: 3 },
      { size: "M", stock: 6 },
      { size: "L", stock: 4 },
      { size: "XL", stock: 3 },
    ],
  },
  {
    slug: "runner-01-chalk-amber",
    name: "Runner 01 — Chalk / Amber",
    description:
      "Sculpted technical mesh and suede runner built on a dual-density foam midsole.",
    category: Category.SNEAKER,
    priceCents: 22000,
    imageUrl:
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzY3fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [
      "https://images.unsplash.com/photo-1560769629-975ec94e6a86?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2Mzc0fA&ixlib=rb-4.1.0&q=80&w=1080",
    ],
    variants: [
      { size: "40", stock: 4 },
      { size: "41", stock: 6 },
      { size: "42", stock: 8 },
      { size: "43", stock: 5 },
      { size: "44", stock: 3 },
    ],
  },
  {
    slug: "court-low-slate-white",
    name: "Court Low — Slate / White",
    description:
      "Minimal low-profile leather trainer with tonal heel tab and herringbone cupsole.",
    category: Category.SNEAKER,
    priceCents: 19500,
    imageUrl:
      "https://images.unsplash.com/photo-1621315271772-28b1f3a5df87?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzY4fA&ixlib=rb-4.1.0&q=80&w=1080",
    secondaryImageUrls: [],
    variants: [
      { size: "40", stock: 3 },
      { size: "41", stock: 5 },
      { size: "42", stock: 7 },
      { size: "43", stock: 6 },
      { size: "44", stock: 4 },
    ],
  },
];

const LOOKS: readonly SeedLook[] = [
  {
    slug: "studio-day",
    title: "01 · Studio Day",
    subtitle: "Crisp chalk jersey balanced by wide tailored charcoal",
    modelImageUrl:
      "https://images.unsplash.com/photo-1584983801173-0903840a36d6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzcwfA&ixlib=rb-4.1.0&q=80&w=1080",
    bundleDiscountPct: 10,
    sortOrder: 1,
    items: [
      { productSlug: "boxy-studio-tee-chalk", pinX: 48, pinY: 36, sortOrder: 1 },
      {
        productSlug: "wide-tailored-trouser-charcoal",
        pinX: 52,
        pinY: 64,
        sortOrder: 2,
      },
      { productSlug: "court-low-slate-white", pinX: 55, pinY: 88, sortOrder: 3 },
    ],
  },
  {
    slug: "monochrome-drift",
    title: "02 · Monochrome Drift",
    subtitle: "Tonal noir layers anchored with sculpted runner contrast",
    modelImageUrl:
      "https://images.unsplash.com/photo-1586447853141-5d62abeb77af?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzcxfA&ixlib=rb-4.1.0&q=80&w=1080",
    bundleDiscountPct: 10,
    sortOrder: 2,
    items: [
      {
        productSlug: "heavyweight-studio-hoodie-noir",
        pinX: 50,
        pinY: 34,
        sortOrder: 1,
      },
      {
        productSlug: "wide-tailored-trouser-charcoal",
        pinX: 49,
        pinY: 66,
        sortOrder: 2,
      },
      { productSlug: "runner-01-chalk-amber", pinX: 58, pinY: 87, sortOrder: 3 },
    ],
  },
  {
    slug: "concrete-minimal",
    title: "03 · Concrete Minimal",
    subtitle: "Relaxed chalk fleece paired with bone pleat drape",
    modelImageUrl:
      "https://images.unsplash.com/photo-1570653321586-3bb42aaee967?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3wxMTQxODQ1fDB8MXxhbGx8fHx8fHx8fHwxNzk2MTE2MzcyfA&ixlib=rb-4.1.0&q=80&w=1080",
    bundleDiscountPct: 10,
    sortOrder: 3,
    items: [
      {
        productSlug: "relaxed-fleece-hoodie-chalk",
        pinX: 47,
        pinY: 32,
        sortOrder: 1,
      },
      { productSlug: "studio-pleat-pant-bone", pinX: 51, pinY: 62, sortOrder: 2 },
      { productSlug: "runner-01-chalk-amber", pinX: 54, pinY: 89, sortOrder: 3 },
    ],
  },
];

function getRequiredProductId(
  productIdBySlug: ReadonlyMap<string, string>,
  slug: string,
): string {
  const id = productIdBySlug.get(slug);
  if (!id) {
    throw new Error(`Missing seeded product for slug: ${slug}`);
  }
  return id;
}

async function seed(): Promise<void> {
  const productIdBySlug = new Map<string, string>();

  for (const item of PRODUCTS) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        description: item.description,
        category: item.category,
        priceCents: item.priceCents,
        imageUrl: item.imageUrl,
        secondaryImageUrls: item.secondaryImageUrls,
        isActive: true,
      },
      create: {
        slug: item.slug,
        name: item.name,
        description: item.description,
        category: item.category,
        priceCents: item.priceCents,
        imageUrl: item.imageUrl,
        secondaryImageUrls: item.secondaryImageUrls,
        isActive: true,
      },
    });

    productIdBySlug.set(product.slug, product.id);

    for (const variant of item.variants) {
      await prisma.productVariant.upsert({
        where: {
          productId_size: {
            productId: product.id,
            size: variant.size,
          },
        },
        update: {
          stock: variant.stock,
        },
        create: {
          productId: product.id,
          size: variant.size,
          stock: variant.stock,
        },
      });
    }
  }

  for (const lookData of LOOKS) {
    await prisma.$transaction(async (tx) => {
      const look = await tx.look.upsert({
        where: { slug: lookData.slug },
        update: {
          title: lookData.title,
          subtitle: lookData.subtitle,
          modelImageUrl: lookData.modelImageUrl,
          bundleDiscountPct: lookData.bundleDiscountPct,
          sortOrder: lookData.sortOrder,
          isActive: true,
        },
        create: {
          slug: lookData.slug,
          title: lookData.title,
          subtitle: lookData.subtitle,
          modelImageUrl: lookData.modelImageUrl,
          bundleDiscountPct: lookData.bundleDiscountPct,
          sortOrder: lookData.sortOrder,
          isActive: true,
        },
      });

      await tx.lookItem.deleteMany({
        where: { lookId: look.id },
      });

      await tx.lookItem.createMany({
        data: lookData.items.map((lookItem) => ({
          lookId: look.id,
          productId: getRequiredProductId(productIdBySlug, lookItem.productSlug),
          pinX: lookItem.pinX,
          pinY: lookItem.pinY,
          sortOrder: lookItem.sortOrder,
        })),
      });
    });
  }
}

seed()
  .then(async () => {
    await prisma.$disconnect();
    console.info("Seeded SLAYY catalog (8 products, 3 looks).");
  })
  .catch(async (error: unknown) => {
    console.error("Failed to seed SLAYY catalog:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
