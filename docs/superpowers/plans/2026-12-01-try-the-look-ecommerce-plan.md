# SLAYY — Try the Look E-Commerce Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **SLAYY**, a full-stack interactive "Try the Look" fashion store with swipeable hanging-clothesline and floating-sneaker stages, grid-view toggle, Firebase Auth + Cloud Storage (`Dekont` IBAN receipts & catalog images), atomic Neon PostgreSQL/Prisma inventory & bundle checkout, real-time Firestore order tracking, and a full Admin Dashboard within 4 hours across 4 developers.

**Architecture:** A unified Next.js 16 App Router application deployed on Firebase App Hosting (`Blaze`), backed by Neon PostgreSQL via Prisma as the single source of truth for users, catalog, variants, looks, and transactional orders. Firebase Client & Admin SDKs provide authentication (`Bearer` ID token verified server-side), Cloud Storage uploads (catalog images + private IBAN `Dekont` receipts), and a lightweight Firestore `order_tracking/{orderId}` mirror for real-time status updates via `onSnapshot`.

**Tech Stack:** Next.js 16 (App Router, TypeScript `strict: true`), Tailwind CSS v4 (`@theme`), `shadcn/ui`, Prisma ORM (`@prisma/client`, `@prisma/adapter-pg`), Neon PostgreSQL, `firebase` + `firebase-admin`, `zod` (v4 `.strict()`), `react-hook-form`, `vitest` + `@testing-library/react`.

**Spec:** `docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md`

## Global Constraints

- TypeScript `"strict": true` with `"noUnusedLocals": true`; zero `any`, zero unchecked `as`, zero `!` non-null assertions.
- All runtime request inputs validated with `zod` `.strict()`; handlers consume `parsed.data` exclusively, never raw `req.json()`.
- Prices stored and computed as integer cents (`priceCents: number`); server recalculates all item prices and Look bundle discounts (`bundleDiscountPct`, default `10%`) inside `prisma.$transaction`.
- Studio visual tokens in `app/globals.css`: canvas `#F8F7F4`, ink `#171717`, English UI copy, `mix-blend-mode: multiply` on product/stage cutouts, mobile-first breakpoints (`360px` · `768px` · `1280px`) with zero horizontal body overflow.
- Categories `HOODIE`, `TEE`, and `PANTS` share `<HangingRailStage />` (swipe `scroll-snap` + pendulum sway); `SNEAKER` uses `<FloatingSneakerStage />` (swipe `scroll-snap` + floating shadow); `/shop` exposes an explicit `Stage View ↔ Grid View` toggle (`?category=...&view=stage|grid`).
- Never modify `*.test.ts` or `*.test.tsx` to make a failing test pass; fix the implementation.

## Review Focus

1. **Incomplete Look bundle in cart:** User adds a 3-piece Look (`lookBundleId = "look-1"`) then removes 1 piece before checkout — server must detect missing active Look product(s) and apply `0` discount (`discountCents = 0`).
2. **Split-row duplicate variant stock bypass:** User submits two cart lines referencing the same `variantId` (one standalone, one in a Look bundle) whose combined quantity exceeds `variant.stock` — server must aggregate quantities by `variantId` first and reject with `409 Conflict`.
3. **IBAN order missing `dekontUrl` or shipped before `PAID`:** Submitting `paymentMethod: "IBAN"` without a valid `dekontUrl` returns `422`, and attempting to advance an `IBAN` order to `CONFIRMED`/`SHIPPED`/`DELIVERED` while `paymentStatus !== "PAID"` returns `409 Conflict`.
4. **Double cancellation stock inflation:** Cancelling an already-`CANCELLED` order (or `stockRestored === true`) must not increment `ProductVariant.stock` a second time.
5. **View mode toggle & zero-stock variants:** Switching `Stage View ↔ Grid View` on `/shop` preserves category filtering, handles empty categories cleanly without crashing `scroll-snap` refs, and disables out-of-stock size buttons (`stock === 0`).

---

## File Structure Map

```text
/
├── CLAUDE.md                                     # AI & team architectural guardrails
├── DESIGN.md                                     # Studio #F8F7F4 / #171717 visual tokens & motion rules
├── firebase.json                                 # App Hosting + Firestore/Storage rules config
├── apphosting.yaml                               # Firebase App Hosting runtime & secret bindings
├── firestore.rules                               # Owner/Admin read-only tracking mirror rules
├── storage.rules                                 # Public catalog (admin write) & private dekonts rules
├── prisma/
│   ├── schema.prisma                             # User, Product, ProductVariant, Look, LookItem, Order, OrderItem
│   └── seed.ts                                   # 4 Looks + Hoodies, Tees, Pants, Sneakers seed
├── src/
│   ├── lib/
│   │   ├── env.ts                                # server-only Zod env validation
│   │   ├── prisma.ts                             # Shared PrismaClient singleton
│   │   ├── firebase-client.ts                    # Browser Firebase Auth, Firestore, Storage SDK
│   │   ├── firebase-admin.ts                     # Server verifyIdToken + Firestore tracking mirror writer
│   │   ├── storage-upload.ts                     # Client upload helper (catalog & dekonts, 5MB/MIME guard)
│   │   ├── api-client.ts                         # Single fetchJson<T> checking res.ok + Bearer token
│   │   └── format.ts                             # formatPrice(priceCents) -> "$195.00"
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.types.ts                     # AppUser, Role ("CUSTOMER" | "ADMIN")
│   │   │   ├── auth.server.ts                    # requireAuth(req), requireAdmin(req), syncFirebaseUser()
│   │   │   └── AuthProvider.tsx                  # Client Firebase Auth state + /api/auth/sync
│   │   ├── catalog/
│   │   │   ├── catalog.types.ts                  # ProductDto, VariantDto, LookDto, Category
│   │   │   ├── catalog.schemas.ts                # Zod .strict() schemas for Product & Look CRUD
│   │   │   ├── catalog.service.ts                # Prisma queries & admin mutations for Products & Looks
│   │   │   └── components/
│   │   │       ├── TryTheLookHero.tsx            # Lineup + Pins + Desktop sidebar / Mobile Bottom Sheet
│   │   │       ├── LookBundleModal.tsx           # Per-piece size picker before adding full Look
│   │   │       ├── HangingRailStage.tsx          # Reusable clothesline swipe + pendulum sway (HOODIE/TEE/PANTS)
│   │   │       ├── FloatingSneakerStage.tsx      # Swipeable floating sneaker stage + thumb strip
│   │   │       ├── ProductGridView.tsx           # Standard studio list/grid view
│   │   │       └── CatalogExplorer.tsx           # Category tabs + Stage/Grid view toggle + 4 UI states
│   │   ├── cart/
│   │   │   ├── cart.types.ts                     # CartLine, CartSummary
│   │   │   ├── cart.logic.ts                     # Pure add/remove/update & client preview bundle math
│   │   │   ├── CartProvider.tsx                  # localStorage-synced React state
│   │   │   └── CartDrawer.tsx                    # Slide-over bag drawer
│   │   └── orders/
│   │       ├── orders.types.ts                   # OrderDto, PaymentMethod, PaymentStatus, OrderStatus
│   │       ├── orders.schemas.ts                 # createOrderSchema, reuploadDekontSchema, adminUpdateOrderSchema
│   │       ├── orders.pricing.ts                 # Pure server pricing, variant aggregation & bundle validation
│   │       ├── orders.service.ts                 # Prisma $transaction checkout, Dekont state machine & stock restore
│   │       ├── tracking-mirror.ts                # writeOrderTrackingMirror(order) -> Firestore
│   │       └── components/
│   │           ├── CheckoutForm.tsx              # Shipping + COD / IBAN copy & Dekont upload
│   │           ├── OrderTrackingLive.tsx         # Firestore onSnapshot stepper + Dekont re-upload when REJECTED
│   │           └── AdminOrdersTable.tsx          # Filterable orders, Dekont preview modal, Approve/Reject/Status
│   └── app/
│       ├── globals.css                           # Tailwind v4 @theme + pendulumSway & sneakerFloat keyframes
│       ├── layout.tsx                            # Navbar (Looks, Shop, Bag, Account/Admin) + Providers
│       ├── page.tsx                              # "/" Try the Look showcase
│       ├── shop/page.tsx                         # "/shop" Category tabs + Stage <-> Grid toggle
│       ├── products/[slug]/page.tsx              # Individual piece detail & size selector
│       ├── checkout/page.tsx                     # Checkout flow
│       ├── login/page.tsx                        # Email/Password + Google Sign-In
│       ├── account/page.tsx                      # Customer profile & "My Orders" list
│       ├── orders/[id]/page.tsx                  # Real-time order tracking page
│       ├── admin/
│       │   ├── layout.tsx                        # Admin guard & sidebar
│       │   ├── products/page.tsx                 # Product & size-stock CRUD + Storage upload
│       │   ├── looks/page.tsx                    # Look builder + click-image pin (x%, y%) placer
│       │   └── orders/page.tsx                   # Order & Dekont verification dashboard
│       └── api/
│           ├── health/route.ts                   # Liveness { status: "ok" }
│           ├── ready/route.ts                    # Readiness SELECT 1 on Neon
│           ├── auth/sync/route.ts                # POST sync Firebase token -> Neon User
│           ├── products/route.ts                 # GET catalog products
│           ├── looks/route.ts                    # GET active looks with items & variants
│           ├── orders/route.ts                   # POST create order | GET my orders
│           ├── orders/[id]/route.ts              # GET single owned order | PATCH customer cancel
│           ├── orders/[id]/dekont/route.ts       # PATCH re-upload Dekont when REJECTED
│           └── admin/
│               ├── products/route.ts             # POST product
│               ├── products/[id]/route.ts        # PATCH / DELETE product
│               ├── looks/route.ts                # POST look
│               ├── looks/[id]/route.ts           # PATCH / DELETE look
│               ├── orders/route.ts               # GET all orders with filters (ADMIN)
│               └── orders/[id]/route.ts          # PATCH approve/reject Dekont & update orderStatus
```

---

### Task 1: Repo Foundation, AI Rails, Prisma Schema & Env Validation `[Owner: Person 1 — Tech Lead]`

**Files:**
- Create: `CLAUDE.md`, `DESIGN.md`, `.env.example`, `vitest.config.mts`, `vitest.setup.ts`
- Create: `prisma/schema.prisma`, `src/lib/env.ts`, `src/lib/prisma.ts`, `src/lib/format.ts`
- Test: `src/lib/__tests__/env-and-format.test.ts`

**Interfaces:**
- Produces:
  - `formatPrice(priceCents: number): string` in `src/lib/format.ts`
  - `parseServerEnv(raw: NodeJS.ProcessEnv): ServerEnv` in `src/lib/env.ts`
  - `prisma: PrismaClient` in `src/lib/prisma.ts`
  - Prisma enums `Role`, `Category`, `PaymentMethod`, `PaymentStatus`, `OrderStatus`

- [ ] **Step 1: Scaffold Next.js 16 + TypeScript + Tailwind v4 + Prisma + Vitest in repo root**

Initialize Next.js 16 App Router (`typescript`, `Tailwind v4`), install `@prisma/client`, `@prisma/adapter-pg`, `pg`, `zod`, `firebase`, `firebase-admin`, `react-hook-form`, `@hookform/resolvers`, `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, and devDependencies `prisma`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `vite-tsconfig-paths`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`. Author `CLAUDE.md`, `DESIGN.md`, and `.env.example`.

- [ ] **Step 2: Write the failing test in `src/lib/__tests__/env-and-format.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { formatPrice } from "../format";
import { validateEnvObject } from "../env";

describe("formatPrice & validateEnvObject", () => {
  it("formats integer cents to USD studio string", () => {
    expect(formatPrice(19500)).toBe("$195.00");
    expect(formatPrice(34470)).toBe("$344.70");
  });

  it("fails fast when DATABASE_URL or FIREBASE_PROJECT_ID is missing", () => {
    expect(() => validateEnvObject({})).toThrow();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/__tests__/env-and-format.test.ts`
Expected: FAIL with module not found (`../format`).

- [ ] **Step 4: Author `prisma/schema.prisma`, `src/lib/format.ts`, `src/lib/env.ts`, and `src/lib/prisma.ts`**

Define all 7 models (`User`, `Product`, `ProductVariant` with `@@unique([productId, size])`, `Look`, `LookItem`, `Order` with `stockRestored Boolean @default(false)`, `OrderItem`) matching Spec §5.2, run `npx prisma generate`, and implement `formatPrice` and `validateEnvObject` (`import "server-only"` guarded in `getServerEnv()`).

- [ ] **Step 5: Run test and typecheck**

Run: `npx vitest run src/lib/__tests__/env-and-format.test.ts && npx tsc --noEmit`
Expected: PASS and `0` type errors.

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "feat: initialize Next.js 16, Prisma schema, AI rails, and env validation"
```

---

### Task 2: Firebase Auth, RBAC Guards, Storage & Security Rules `[Owner: Person 1 — Tech Lead]`

**Files:**
- Create: `src/lib/firebase-client.ts`, `src/lib/firebase-admin.ts`, `src/lib/storage-upload.ts`, `src/lib/api-client.ts`
- Create: `src/modules/auth/auth.types.ts`, `src/modules/auth/auth.server.ts`, `src/modules/auth/AuthProvider.tsx`
- Create: `src/app/api/auth/sync/route.ts`, `src/app/api/health/route.ts`, `src/app/api/ready/route.ts`
- Create: `firestore.rules`, `storage.rules`, `firebase.json`, `apphosting.yaml`
- Test: `src/modules/auth/__tests__/auth.server.test.ts`

**Interfaces:**
- Consumes: `prisma` from `src/lib/prisma.ts`
- Produces:
  - `syncFirebaseUser(decoded: { uid: string; email?: string; name?: string }, adminEmails: string[]): Promise<AppUser>`
  - `requireAuth(req: Request): Promise<AppUser>` (throws `AuthError` with `status: 401`)
  - `requireAdmin(req: Request): Promise<AppUser>` (throws `AuthError` with `status: 401 | 403`)
  - `uploadDekontFile(file: File, firebaseUid: string): Promise<string>` & `uploadCatalogImage(file: File): Promise<string>`

- [ ] **Step 1: Write the failing test in `src/modules/auth/__tests__/auth.server.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { resolveRoleForEmail, validateUploadFile } from "../auth.server";

describe("auth role resolution & upload validation", () => {
  it("grants ADMIN only to emails in ADMIN_EMAILS case-insensitively", () => {
    expect(resolveRoleForEmail("Lead@Team.com", ["lead@team.com"])).toBe("ADMIN");
    expect(resolveRoleForEmail("buyer@team.com", ["lead@team.com"])).toBe("CUSTOMER");
  });

  it("accepts images and PDFs <= 5MB for Dekont and rejects .exe or > 5MB", () => {
    expect(() => validateUploadFile({ type: "application/pdf", size: 1024 * 1024 }, "dekont")).not.toThrow();
    expect(() => validateUploadFile({ type: "application/x-msdownload", size: 500 }, "dekont")).toThrow();
    expect(() => validateUploadFile({ type: "image/png", size: 6 * 1024 * 1024 }, "dekont")).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/auth/__tests__/auth.server.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement Firebase SDKs, `auth.server.ts`, `storage-upload.ts`, `AuthProvider.tsx`, `/api/auth/sync`, `/api/health`, `/api/ready`, and Firebase rules**

Note: Delegate authoring `firestore.rules` to `firestore-rules-author` subagent (allow read on `order_tracking/{orderId}` only when `request.auth != null && (resource.data.firebaseUid == request.auth.uid || request.auth.token.role == 'ADMIN')`; deny all client writes). Configure `storage.rules` for `public/catalog/**` and `private/dekonts/{uid}/**`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/modules/auth/__tests__/auth.server.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: add Firebase auth sync, RBAC guards, storage helpers, and security rules"
```

---

### Task 3: Atomic Order Pricing, Bundle Validation, Checkout API & Firestore Mirror `[Owner: Person 1 — Tech Lead]`

**Files:**
- Create: `src/modules/orders/orders.types.ts`, `src/modules/orders/orders.schemas.ts`, `src/modules/orders/orders.pricing.ts`, `src/modules/orders/orders.service.ts`, `src/modules/orders/tracking-mirror.ts`
- Create: `src/app/api/orders/route.ts`, `src/app/api/orders/[id]/route.ts`, `src/app/api/orders/[id]/dekont/route.ts`
- Test: `src/modules/orders/__tests__/orders.pricing.test.ts`

**Interfaces:**
- Consumes: `prisma`, `requireAuth`
- Produces:
  - `computeAuthoritativeOrder(input: PricingInput): PricingResult` (throws `ConflictError(409)` on insufficient aggregated stock)
  - `createOrder(userId: string, firebaseUid: string, payload: CreateOrderInput): Promise<OrderDto>`
  - `reuploadDekont(userId: string, orderId: string, dekontUrl: string): Promise<OrderDto>`
  - `cancelCustomerOrder(userId: string, orderId: string): Promise<OrderDto>`

- [ ] **Step 1: Write failing tests covering Review Focus #1, #2, and #3 in `src/modules/orders/__tests__/orders.pricing.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { computeAuthoritativeOrder } from "../orders.pricing";
import { createOrderSchema } from "../orders.schemas";

const catalog = {
  variants: new Map([
    ["v-hoodie-m", { id: "v-hoodie-m", productId: "p-hoodie", size: "M", stock: 1, priceCents: 20000, productName: "Studio Hoodie" }],
    ["v-shoe-42", { id: "v-shoe-42", productId: "p-shoe", size: "42", stock: 3, priceCents: 15000, productName: "Runner 12" }],
  ]),
  looks: new Map([
    ["look-1", { id: "look-1", bundleDiscountPct: 10, requiredProductIds: ["p-hoodie", "p-shoe"] }],
  ]),
};

describe("authoritative order pricing & stock rules", () => {
  it("applies 10% bundle discount when all active Look products are present", () => {
    const res = computeAuthoritativeOrder(
      [
        { variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" },
        { variantId: "v-shoe-42", quantity: 1, lookBundleId: "look-1" },
      ],
      catalog
    );
    expect(res.subtotalCents).toBe(35000);
    expect(res.discountCents).toBe(3500);
    expect(res.totalCents).toBe(31500);
  });

  it("Review Focus #1: applies 0 discount if a piece of the Look was removed from cart", () => {
    const res = computeAuthoritativeOrder(
      [{ variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" }],
      catalog
    );
    expect(res.discountCents).toBe(0);
    expect(res.totalCents).toBe(20000);
  });

  it("Review Focus #2: aggregates duplicate variantIds across standalone and bundle lines and throws 409 when exceeding stock", () => {
    expect(() =>
      computeAuthoritativeOrder(
        [
          { variantId: "v-hoodie-m", quantity: 1 },
          { variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" },
        ],
        catalog
      )
    ).toThrow(/Out of stock/i);
  });

  it("Review Focus #3: rejects IBAN checkout without dekontUrl", () => {
    const parsed = createOrderSchema.safeParse({
      items: [{ variantId: "v-shoe-42", quantity: 1 }],
      paymentMethod: "IBAN",
      shippingName: "Omar",
      shippingPhone: "+905551112233",
      shippingAddress: "Besiktas St 10",
      shippingCity: "Istanbul",
    });
    expect(parsed.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/orders/__tests__/orders.pricing.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `orders.schemas.ts`, `orders.pricing.ts`, `tracking-mirror.ts`, `orders.service.ts` (`prisma.$transaction`), and `/api/orders` routes**

Ensure `GET /api/orders/[id]` checks `order.userId === user.id` (returning `404` otherwise to prevent BOLA), and `PATCH /api/orders/[id]/dekont` only permits re-upload when `order.paymentStatus === "REJECTED"`, resetting `paymentStatus` to `"WAITING_REVIEW"` and syncing Firestore `order_tracking/{orderId}`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/modules/orders/__tests__/orders.pricing.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: implement atomic order checkout, Look bundle pricing, and Dekont endpoints"
```

---

### Task 4: Public Catalog APIs, Seed Data & Studio Layout `[Owner: Person 4 + Person 2 Sync]`

**Files:**
- Create: `src/modules/catalog/catalog.types.ts`, `src/modules/catalog/catalog.schemas.ts`, `src/modules/catalog/catalog.service.ts`
- Create: `src/app/api/products/route.ts`, `src/app/api/looks/route.ts`, `prisma/seed.ts`
- Modify: `src/app/globals.css`, `src/app/layout.tsx`
- Test: `src/modules/catalog/__tests__/catalog.schemas.test.ts`

**Interfaces:**
- Produces:
  - `listPublicProducts(category?: Category): Promise<ProductDto[]>`
  - `getProductBySlug(slug: string): Promise<ProductDto | null>`
  - `listPublicLooks(): Promise<LookDto[]>`
  - Studio CSS `@theme` tokens (`--color-canvas: #f8f7f4`, `--color-ink: #171717`) + `.cutout-blend { mix-blend-mode: multiply; }` + `@keyframes pendulumSway` & `@keyframes sneakerFloat`

- [ ] **Step 1: Write failing schema test in `src/modules/catalog/__tests__/catalog.schemas.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { createLookSchema, createProductSchema } from "../catalog.schemas";

describe("catalog strict schemas", () => {
  it("rejects unknown fields via .strict() and validates pin coordinates 0..100", () => {
    expect(
      createProductSchema.safeParse({
        name: "Heavy Hoodie",
        slug: "heavy-hoodie",
        description: "480gsm cotton",
        category: "HOODIE",
        priceCents: 19500,
        imageUrl: "https://example.com/h.png",
        variants: [{ size: "M", stock: 5 }],
        extraField: true,
      }).success
    ).toBe(false);

    expect(
      createLookSchema.safeParse({
        title: "01 · Studio Day",
        slug: "studio-day",
        modelImageUrl: "https://example.com/m.png",
        bundleDiscountPct: 10,
        items: [{ productId: "p1", pinX: 120, pinY: 40, sortOrder: 0 }],
      }).success
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/catalog/__tests__/catalog.schemas.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `catalog.types.ts`, `catalog.schemas.ts`, `catalog.service.ts`, `/api/products`, `/api/looks`, `prisma/seed.ts` (4 curated studio Looks + Hoodies, Tees, Pants, Sneakers), and Studio `globals.css` + `layout.tsx`**

- [ ] **Step 4: Run test and typecheck**

Run: `npx vitest run src/modules/catalog/__tests__/catalog.schemas.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: add catalog APIs, studio design tokens, and initial lookbook seed"
```

---

### Task 5: Storefront Motion Experiences & Stage/Grid Toggle `[Owner: Person 2 — Storefront & Motion]`

**Files:**
- Create: `src/modules/catalog/components/TryTheLookHero.tsx`, `src/modules/catalog/components/LookBundleModal.tsx`
- Create: `src/modules/catalog/components/HangingRailStage.tsx`, `src/modules/catalog/components/FloatingSneakerStage.tsx`
- Create: `src/modules/catalog/components/ProductGridView.tsx`, `src/modules/catalog/components/CatalogExplorer.tsx`
- Create: `src/app/page.tsx`, `src/app/shop/page.tsx`, `src/app/products/[slug]/page.tsx`
- Test: `src/modules/catalog/__tests__/CatalogExplorer.test.tsx`

**Interfaces:**
- Consumes: `ProductDto`, `LookDto`, `CartProvider.addItem` / `addLookBundle`
- Produces:
  - `/` (`TryTheLookHero`: horizontal `scroll-snap` model lineup, pulsing `+` pins, desktop right panel + mobile swipeable Bottom Sheet, `Complete the look` 10% bundle modal)
  - `/shop` (`CatalogExplorer`: tabs `All | Hoodies | T-Shirts | Pants | Sneakers` + `Stage View ↔ Grid View` toggle; `HOODIE | TEE | PANTS` render `<HangingRailStage />` with hanger + rope + swipe `pendulumSway`; `SNEAKER` renders `<FloatingSneakerStage />` with swipe + floating shadow; `Grid View` & `All` render `<ProductGridView />`)

- [ ] **Step 1: Write failing component test covering Review Focus #5 in `src/modules/catalog/__tests__/CatalogExplorer.test.tsx`**

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CatalogExplorer } from "../components/CatalogExplorer";

const sampleProducts = [
  {
    id: "p1",
    slug: "studio-hoodie",
    name: "Studio Hoodie",
    description: "Heavy fleece",
    category: "HOODIE" as const,
    priceCents: 19500,
    imageUrl: "https://example.com/hoodie.png",
    secondaryImageUrls: [],
    variants: [
      { id: "v-s", size: "S", stock: 0 },
      { id: "v-m", size: "M", stock: 4 },
    ],
  },
];

describe("CatalogExplorer Stage <-> Grid toggle & stock guards", () => {
  it("renders HangingRailStage for HOODIE/TEE/PANTS, toggles to Grid View, and disables 0-stock sizes", async () => {
    const user = userEvent.setup();
    render(<CatalogExplorer products={sampleProducts} initialCategory="HOODIE" initialView="stage" onAddToCart={vi.fn()} />);

    expect(screen.getByTestId("hanging-rail-stage")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "S" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "M" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /grid view/i }));
    expect(screen.getByTestId("product-grid-view")).toBeInTheDocument();
  });

  it("renders friendly empty state without crashing when a category has 0 items", () => {
    render(<CatalogExplorer products={[]} initialCategory="PANTS" initialView="stage" onAddToCart={vi.fn()} />);
    expect(screen.getByText(/no pieces in this category/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/catalog/__tests__/CatalogExplorer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `HangingRailStage`, `FloatingSneakerStage` (swipe-driven via `scroll-snap` + pointer drag, NOT button-only), `ProductGridView`, `CatalogExplorer`, `TryTheLookHero`, `LookBundleModal`, and pages `/`, `/shop`, `/products/[slug]`**

Ensure every image uses `.cutout-blend` (`mix-blend-mode: multiply`), every fetching view handles Loading / Error+Retry / Empty / Success, and mobile `360px` has zero unwanted horizontal overflow.

- [ ] **Step 4: Run test and typecheck**

Run: `npx vitest run src/modules/catalog/__tests__/CatalogExplorer.test.tsx && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: build Try the Look hero, swipe hanging rail, floating sneakers, and grid toggle"
```

---

### Task 6: Cart, COD/IBAN Dekont Checkout & Live Customer Order Tracking `[Owner: Person 3 — Customer Flow]`

**Files:**
- Create: `src/modules/cart/cart.types.ts`, `src/modules/cart/cart.logic.ts`, `src/modules/cart/CartProvider.tsx`, `src/modules/cart/CartDrawer.tsx`
- Create: `src/modules/orders/components/CheckoutForm.tsx`, `src/modules/orders/components/OrderTrackingLive.tsx`
- Create: `src/app/login/page.tsx`, `src/app/checkout/page.tsx`, `src/app/account/page.tsx`, `src/app/orders/[id]/page.tsx`
- Test: `src/modules/cart/__tests__/cart.logic.test.ts`

**Interfaces:**
- Consumes: `uploadDekontFile`, `AuthProvider`, `POST /api/orders`, `PATCH /api/orders/[id]/dekont`, Firestore `onSnapshot(doc(db, "order_tracking", orderId))`
- Produces: `CartProvider` (`useCart()`), `/login`, `/checkout`, `/account`, `/orders/[id]`

- [ ] **Step 1: Write failing cart immutability & bundle preview test in `src/modules/cart/__tests__/cart.logic.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { addCartLine, removeCartLine } from "../cart.logic";

describe("cart pure logic", () => {
  it("does not mutate input array and merges identical variantId + lookBundleId lines", () => {
    const initial = [{ variantId: "v1", productId: "p1", name: "Tee", size: "M", unitPriceCents: 9000, quantity: 1 }];
    const frozen = Object.freeze([...initial]);
    const next = addCartLine(frozen, { variantId: "v1", productId: "p1", name: "Tee", size: "M", unitPriceCents: 9000, quantity: 1 });
    expect(next).toHaveLength(1);
    expect(next[0].quantity).toBe(2);
    expect(removeCartLine(next, "v1", undefined)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/cart/__tests__/cart.logic.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement Cart module, Login page, Checkout page (COD vs IBAN copy button + Firebase Storage `Dekont` upload), Account page, and `OrderTrackingLive` (`onSnapshot` real-time status badge + Dekont re-upload form when `paymentStatus === "REJECTED"`)**

- [ ] **Step 4: Run test and typecheck**

Run: `npx vitest run src/modules/cart/__tests__/cart.logic.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: add cart, COD and IBAN Dekont checkout, customer account, and live order tracking"
```

---

### Task 7: Full Admin Dashboard (Catalog, Pin Placer & Dekont Order Management) `[Owner: Person 4 — Admin Full-Stack]`

**Files:**
- Create: `src/app/api/admin/products/route.ts`, `src/app/api/admin/products/[id]/route.ts`
- Create: `src/app/api/admin/looks/route.ts`, `src/app/api/admin/looks/[id]/route.ts`
- Create: `src/app/api/admin/orders/route.ts`, `src/app/api/admin/orders/[id]/route.ts`
- Create: `src/modules/orders/components/AdminOrdersTable.tsx`
- Create: `src/app/admin/layout.tsx`, `src/app/admin/products/page.tsx`, `src/app/admin/looks/page.tsx`, `src/app/admin/orders/page.tsx`
- Test: `src/modules/orders/__tests__/admin-order-transitions.test.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `uploadCatalogImage`, `writeOrderTrackingMirror`, `prisma`
- Produces: Admin APIs & UI for Products/Variants CRUD, interactive click-to-place `(pinX, pinY)` Look builder, and Order/Dekont verification dashboard

- [ ] **Step 1: Write failing state-machine tests covering Review Focus #3 and #4 in `src/modules/orders/__tests__/admin-order-transitions.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { computeAdminOrderTransition } from "../orders.service";

describe("admin order & Dekont transition rules", () => {
  it("Review Focus #3: blocks advancing an IBAN order to SHIPPED while paymentStatus is WAITING_REVIEW or REJECTED", () => {
    expect(() =>
      computeAdminOrderTransition(
        { paymentMethod: "IBAN", paymentStatus: "WAITING_REVIEW", orderStatus: "PENDING", stockRestored: false },
        { orderStatus: "SHIPPED" }
      )
    ).toThrow(/payment must be PAID/i);
  });

  it("approving Dekont sets paymentStatus=PAID and orderStatus=CONFIRMED", () => {
    const next = computeAdminOrderTransition(
      { paymentMethod: "IBAN", paymentStatus: "WAITING_REVIEW", orderStatus: "PENDING", stockRestored: false },
      { action: "APPROVE_DEKONT" }
    );
    expect(next.paymentStatus).toBe("PAID");
    expect(next.orderStatus).toBe("CONFIRMED");
    expect(next.shouldRestoreStock).toBe(false);
  });

  it("Review Focus #4: cancelling restores stock once and sets shouldRestoreStock=false if already restored", () => {
    const first = computeAdminOrderTransition(
      { paymentMethod: "IBAN", paymentStatus: "REJECTED", orderStatus: "PENDING", stockRestored: false },
      { orderStatus: "CANCELLED" }
    );
    expect(first.shouldRestoreStock).toBe(true);

    const second = computeAdminOrderTransition(
      { paymentMethod: "IBAN", paymentStatus: "REJECTED", orderStatus: "CANCELLED", stockRestored: true },
      { orderStatus: "CANCELLED" }
    );
    expect(second.shouldRestoreStock).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/orders/__tests__/admin-order-transitions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `computeAdminOrderTransition` + transactional `adminUpdateOrder`, `/api/admin/*` routes, and `/admin/{products,looks,orders}` pages (including click-on-image `(x%, y%)` pin placer and Dekont modal preview)**

- [ ] **Step 4: Run test and typecheck**

Run: `npx vitest run src/modules/orders/__tests__/admin-order-transitions.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: add full admin dashboard for catalog, interactive look pins, and Dekont verification"
```

---

### Task 8: End-to-End Integration, Production Build, Seed & Firebase App Hosting Deploy `[Owner: All 4 — Led by Person 1]`

**Files:**
- Modify: `README.md`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: All Tasks 1–7

- [ ] **Step 1: Configure GitHub Actions CI gate (`.github/workflows/ci.yml`) and evidence-based `README.md`**

Include architecture diagram, setup steps (`cp .env.example .env.local`, `npx prisma migrate deploy`, `npx prisma db seed`), RBAC & Dekont state-machine table, and local fallback demo instructions.

- [ ] **Step 2: Run full test suite, linter, typecheck, and production build**

Run: `npm run typecheck && npm test && npm run build`
Expected: All unit/component tests PASS, `0` TS errors, Next.js 16 production build succeeds cleanly.

- [ ] **Step 3: Apply Neon migrations, seed catalog, and deploy to Firebase App Hosting**

Run:
```bash
npx prisma migrate deploy
npx prisma db seed
npx -y firebase-tools@latest deploy --only firestore:rules,storage
npx -y firebase-tools@latest deploy --only apphosting
```
Expected: Live HTTPS Firebase App Hosting URL responds `200` on `/api/health` and `/api/ready`, and live 2-window demo (Customer IBAN Dekont upload ↔ Admin Approve ↔ Real-Time `onSnapshot` tracking update) succeeds.

- [ ] **Step 4: Commit final release artifacts**

```bash
git add README.md .github/workflows/ci.yml
git commit -m "chore: add CI workflow and hackathon demo documentation"
git push origin main
```
