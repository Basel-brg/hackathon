# SLAYY — Engineering & Agent Rules

Minimalist studio fashion e-commerce (**Try the Look**) built with Next.js, TypeScript, Tailwind CSS v4, Prisma + Neon PostgreSQL, and Firebase (Auth, Cloud Storage, Firestore, App Hosting).

## 1. TypeScript & Code Discipline
- `tsconfig.json` has `"strict": true`.
- **NO `any`**, **NO unchecked `as` casts**, **NO non-null assertions (`!`)**. Use type guards, `zod` parsing, or proper narrowing instead.
- Validate **all** API inputs and route payloads with `zod` `.strict()`. Always consume `parsed.data` only — never read raw `req.json()` properties directly.
- Never edit `*.test.ts` or `*.test.tsx` to make a failing test pass; fix the implementation instead.
- Before finishing any task, run `npm run typecheck` and `npm test`.

## 2. Team Ownership (`docs/team/`)
- Respect the teammate file ownership boundaries defined in:
  - `docs/team/leader-checklist.md`
  - `docs/team/person-1-storefront-and-motion.md`
  - `docs/team/person-2-checkout-and-tracking.md`
  - `docs/team/person-3-admin-dashboard.md`
- **Never edit another teammate's owned files.** Coordinate contract or shared-file changes through the Tech Lead.

## 3. Security, Pricing & Auth Invariants
- **Never trust client-supplied prices or discounts.** The server MUST recalculate all item prices (`unitPriceCents`), subtotals, and the `10%` Look bundle discount (`bundleDiscountPct`) from Neon/Prisma inside `prisma.$transaction`.
- Inventory checks and decrements (`stock >= quantity`, `stock: { decrement: qty }`) MUST run atomically inside `prisma.$transaction`. Return `409 Conflict` with item/size details if out of stock.
- Enforce `requireAuth` on all authenticated customer routes and `requireAdmin` on all `/api/admin/*` routes. Never rely on client UI hiding for authorization.
- Prevent BOLA/IDOR: customer order routes (`/api/orders/[id]`, `/api/orders/[id]/dekont`) MUST verify `order.userId === user.id` (return `404` otherwise).

## 4. Studio UI & React Standards
- **Studio palette & blending:**
  - Canvas: `#F8F7F4` (ivory studio background)
  - Primary Ink / CTA: `#171717`
  - Apply `.cutout-blend` (`mix-blend-mode: multiply`) on product/cutout images so white-background photos blend seamlessly into `#F8F7F4`.
- **Responsive breakpoints:** Mobile-first across `360px`, `768px`, and `1280px`. No broken horizontal page overflow outside swipe containers.
- **Four explicit UI states:** Every async view MUST handle **Loading**, **Error + Retry**, **Empty**, and **Success**.
- **JSX conditionals:** Always keep a strict boolean on the left of `&&` (e.g., `items.length > 0 && ...`, never `items.length && ...`) so `0` is never rendered.
