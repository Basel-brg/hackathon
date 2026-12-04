<p align="center">
  <img src="docs/logo.svg" width="88" alt="SLAYY logo" />
</p>

<h1 align="center">SLAYY — Try the Look</h1>

<p align="center">
  A shoppable fashion lookbook: see the full outfit on a model, tap any piece, and buy the whole look in one go.
  <br />
  Built by a <b>4-developer team in 4 hours</b>.
</p>

<p align="center">
  <a href="https://slayy.site"><b>🔗 Live demo — slayy.site</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#getting-started">Getting started</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript strict" />
  <img src="https://img.shields.io/badge/Prisma-Neon%20Postgres-2D3748?logo=prisma" alt="Prisma + Neon" />
  <img src="https://img.shields.io/badge/Firebase-Auth%20·%20Storage%20·%20Firestore-FFCA28?logo=firebase&logoColor=black" alt="Firebase" />
  <img src="https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind v4" />
</p>

![SLAYY — Try the Look home](docs/screenshots/home.jpg)

---

## The problem

Buying clothes online is guesswork. Shoppers see one product at a time on a blank grid, can't picture how pieces work together, and give up before checkout. Small stores that rely on bank transfers also lose hours checking payment receipts by hand.

## The solution

SLAYY sells **complete outfits, not single items**. Each look shows a model wearing the full outfit with tappable pins on every piece. Shoppers pick a size for each item and add the whole look at a **10% bundle discount**, or buy one piece on its own. After checkout they can track their order live, and admins approve bank-transfer receipts from one dashboard.

## Signature experience

| Stage | What it feels like |
|---|---|
| **Try the Look** | Swipe through 7 styled looks. Pulsing `+` pins sit on each garment. On desktop, an *In this look* drawer lists every piece. On mobile, a bottom sheet lets you choose sizes and add the full bundle. |
| **Hanging rail** | Hoodies, tees and pants hang from hangers on a real rail. Swipe or drag it, and the centered piece settles with a gentle pendulum sway. |
| **Floating sneakers** | Sneakers float above a soft shadow that breathes with them. Swipe between pairs or jump using the thumbnail strip. |
| **Stage ↔ Grid** | A single toggle (`?view=stage \| grid`) switches to a clean studio grid for faster browsing. |

<table>
  <tr>
    <td><img src="docs/screenshots/hanging-rail.jpg" alt="Hanging rail stage" /></td>
    <td><img src="docs/screenshots/floating-sneakers.jpg" alt="Floating sneaker stage" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/shop.jpg" alt="Studio grid view" /></td>
    <td align="center"><img src="docs/screenshots/mobile.jpg" width="260" alt="Mobile Try the Look with bottom sheet" /></td>
  </tr>
</table>

## Features

### Shoppers
- Shoppable lookbook with pins, per-item size selection and a **10% bundle discount on the full look**
- Interactive category stages (hanging rail and floating sneakers) plus a grid view, with filters stored in the URL
- Cart drawer, then checkout with **Cash on Delivery** or **IBAN bank transfer**
- Upload a bank receipt (*dekont*, image or PDF) straight to cloud storage
- **Live order tracking** powered by a Firestore mirror of the order status
- Account page with profile editing, password change, saved addresses (full CRUD) and order history
- Email/password and Google sign-in

### Admins
- Product, size variant and stock management, with image upload and **automatic background removal**
- **Visual look builder**: click on the model photo to place pins (`x%`, `y%`), link them to products and set the bundle discount
- Order management: preview the uploaded receipt, **approve or reject the payment**, and move orders through `PENDING → CONFIRMED → SHIPPED → DELIVERED`, or `CANCELLED`, which restocks the items automatically

### Engineering highlights
- **Prices are always calculated on the server.** Totals and bundle discounts are recomputed server-side and never taken from the browser.
- **Overselling is impossible.** Stock decrements and order creation run in a single `prisma.$transaction`, and the API returns `409` when stock runs out.
- **Each user can only reach their own data.** Every customer query is scoped to the verified user, so nobody can read someone else's order or receipt (BOLA prevention).
- **All input is validated.** Every request body and query goes through a `zod` `.strict()` schema.
- **Firebase ID tokens are verified on the server** with `firebase-admin`, and the `ADMIN` role comes from an allow-list.
- **Health checks** are exposed at `/api/health` (liveness) and `/api/ready` (database readiness).
- Strict TypeScript, with Vitest + Testing Library tests across auth, cart, catalog, account and orders.

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser"]
    UI["Next.js App Router<br/>Stages · Cart · Checkout"]
    FBA["Firebase Auth SDK"]
  end

  subgraph Server["Next.js on Firebase App Hosting"]
    RH["Route Handlers /api/*<br/>zod · RBAC · pricing"]
  end

  DB[("Neon PostgreSQL<br/>via Prisma")]
  ST[("Firebase Storage<br/>product images · dekont")]
  FS[("Firestore<br/>live order mirror")]

  FBA -- "ID token" --> UI
  UI -- "Bearer token" --> RH
  RH -- "verifyIdToken" --> FBA
  RH -- "$transaction" --> DB
  RH -- "upload" --> ST
  RH -- "status updates" --> FS
  FS -- "onSnapshot" --> UI
```

**Neon PostgreSQL is the single source of truth** for users, products, variants, looks and orders. Firebase handles sign-in, file storage and a read-only Firestore mirror that powers live tracking.

### Data model

`User` · `Address` · `Product` · `ProductVariant` (size + stock) · `Look` · `LookItem` (pin `x/y` → product) · `Order` · `OrderItem`

## Roles & permissions

| Capability | Guest | Customer | Admin |
|---|:---:|:---:|:---:|
| Browse looks, stages and products | ✅ | ✅ | ✅ |
| Cart | ✅ | ✅ | ✅ |
| Checkout and receipt upload | — | Own only | ✅ |
| Order history and live tracking | — | Own only | All |
| Profile and saved addresses | — | Own only | Own only |
| Manage products, looks and orders | — | — | ✅ |

## Tech stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 (App Router) · React 19 · TypeScript (strict) |
| Styling | Tailwind CSS v4 · CVA · Lucide icons |
| Data | Neon PostgreSQL · Prisma 6 |
| Auth | Firebase Auth (email/password + Google) · `firebase-admin` |
| Files & realtime | Firebase Cloud Storage · Firestore |
| Forms & validation | React Hook Form · Zod |
| Testing | Vitest · Testing Library · jsdom |
| Hosting | Firebase App Hosting → [slayy.site](https://slayy.site) |

## Project structure

```
src/
├─ app/                 # Routes only: pages, layouts, API route handlers
│  ├─ admin/            # Products, looks, orders dashboards
│  ├─ api/              # REST endpoints (/api/products, /api/orders, /api/admin/…)
│  └─ shop · checkout · account · orders · login
├─ modules/             # Feature modules (logic + components + tests)
│  ├─ catalog/          # Looks, products, stages, pin builder
│  ├─ cart/             # Cart provider, drawer, bundle logic
│  ├─ orders/           # Pricing, checkout, admin transitions, tracking mirror
│  ├─ account/          # Profile, password, addresses
│  └─ auth/             # Firebase session + server verification
└─ lib/                 # env, prisma, firebase, storage upload, api client
prisma/                 # schema, migrations, seed (20 products · 7 looks)
```

## Getting started

**Requirements:** Node.js 20+, a [Neon](https://neon.tech) database and a Firebase project with Auth, Storage and Firestore enabled.

```bash
git clone https://github.com/Basel-brg/slayy.git
cd slayy
npm install
cp .env.example .env.local   # fill in Neon + Firebase values
npm run db:migrate           # apply Prisma migrations
npm run db:seed              # 20 products · 7 looks
npm run dev                  # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate the Prisma client and build for production |
| `npm run typecheck` | Run the TypeScript checks |
| `npm test` | Run the Vitest suite |
| `npm run db:deploy` | Apply migrations in production |

All required variables are documented in [`.env.example`](.env.example). Admin accounts are set through `ADMIN_EMAILS`.

## Team

Built in a 4-hour hackathon with strict per-person file ownership, so four people could merge into `main` without conflicts.

| Role | Owner | Scope |
|---|---|---|
| Tech lead | [@Basel-brg](https://github.com/Basel-brg) | Foundation, Neon + Firebase setup, schema, PR reviews, deployment |
| Storefront & motion | [@Eng-younesAsaad](https://github.com/Eng-younesAsaad) | Try the Look hero, hanging rail, floating sneakers, grid toggle |
| Cart, checkout & tracking | Team member | Cart, COD/IBAN checkout, receipt upload, live tracking |
| Admin dashboard | Team member | Product/variant CRUD, look pin builder, receipt verification |

Planning documents: [design spec](docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md) · [implementation plan](docs/superpowers/plans/2026-12-01-try-the-look-ecommerce-plan.md) · [team task files](docs/team/) · [design tokens](DESIGN.md)

## Out of scope

Card payment gateways, reviews, wishlists, coupons, multi-currency, multi-language and email/SMS notifications. Live tracking happens entirely in-app.
