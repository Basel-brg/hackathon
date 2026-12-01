# دليل القائد التقني (Tech Lead — Basel): التأسيس المشترك وإدارة الدمج

هذا الملف خاص بك أنت كليدر لضبط إيقاع الفريق ومنع أي تعطل خلال الـ 4 ساعات.

---

## 1. دورك الأساسي قبل تفرّع الثلاثة (أول 25–30 دقيقة على `main`)

قبل أن يبدأ الأعضاء الثلاثة بسحب `main` وإنشاء فروعهم، نجهز على `main` القاعدة المشتركة مرة واحدة:
1. تهيئة مشروع **Next.js 16 + TypeScript (`strict: true`) + Tailwind v4 + Vitest**.
2. كتابة `prisma/schema.prisma` + `prisma/seed.ts` + `src/lib/prisma.ts` + `src/lib/env.ts` + `src/lib/format.ts`.
3. إعداد `src/lib/firebase-client.ts` + `src/lib/firebase-admin.ts` + `src/lib/storage-upload.ts` + `src/modules/auth/*` + `/api/auth/sync` + `/api/health` + `/api/ready`.
4. وضع `CLAUDE.md` و `DESIGN.md` و `firestore.rules` و `storage.rules` و `.env.example` والهيكل الأساسي لـ `layout.tsx` و `globals.css`.
5. دفع (`git push origin main`) ومشاركة ملف `.env.local` مع زملائك الثلاثة في قناة الفريق الخاصة (أبداً لا ترفع `.env.local` على Git!).

---

## 2. جدول فروع الفريق وعدم التصادم

| الشخص | الملف المرجعي له | اسم فرع الـ Git | نطاق ملكيته المعزول |
| :--- | :--- | :--- | :--- |
| **أنت (الليدر)** | `docs/team/leader-checklist.md` | `main` (ثم مراجعة الـ PRs) | التأسيس، `prisma/*`, `src/lib/*`, `src/modules/auth/*`, قواعد Firebase، والنشر |
| **العضو 1** | `docs/team/person-1-storefront-and-motion.md` | `feat/storefront-motion` | `Try the Look` + حبل الملابس المعلّقة (`Hoodies/Tees/Pants`) + الأحذية الطافية + `Grid View` |
| **العضو 2** | `docs/team/person-2-checkout-and-tracking.md` | `feat/customer-checkout-tracking` | السلة + الدخول + الدفع (`COD` / `IBAN + Dekont`) + حساب العميل والتتبع اللحظي |
| **العضو 3** | `docs/team/person-3-admin-dashboard.md` | `feat/admin-dashboard` | لوحة تحكم الأدمن الكاملة (المنتجات، وضع الـ `Pins` على الإطلالات، اعتماد الـ `Dekont` والطلبات) |

> **ملاحظة ذهبية:** تم فصل ملفات الخدمات بحيث يكتب العضو (1) في `catalog.public.ts`، والعضو (2) في `orders.customer.ts`، والعضو (3) في `catalog.admin.ts` و `orders.admin.ts` — أي **صفر تصادم (`Zero Merge Conflicts`)** عند دمج الفروع الثلاثة!

---

## 3. التوقيت الذهبي للـ 4 ساعات

- **00:00 – 00:30:** تجهيز التأسيس على `main` + توزيع `.env.local` + سحب الأعضاء الثلاثة لـ `main` وفتح فروعهم.
- **00:30 – 02:45:** بناء متوازٍ للثلاثة (كل عضو ينفذ ملفه ويشغّل اختباراته). أنت تتابع تقدمهم وتجهز صور `Seed Data` الأنيقة وربط `Firebase App Hosting`.
- **02:45 – 03:30 (`Feature Freeze` والتكامل):** دمج الـ 3 PRs بالترتيب (`feat/customer-checkout-tracking` ← `feat/storefront-motion` ← `feat/admin-dashboard`)، تشغيل `npm test && npm run build`.
- **03:30 – 04:00:** رفع الترحيلات والـ `Seed` على `Neon`، النشر على `Firebase App Hosting`، تجهيز نسخة `localhost` احتياطية جاهزة للعرض، وعمل بروفة الديمو الحي بشاشتين متجاورتين (رفع عميل للـ `Dekont` ← اعتماد الأدمن ← تحديث حالة الطلب لحظياً بدون Refresh!).
