# ملف مهام العضو (3) — متجر SLAYY: لوحة تحكم الأدمن الشاملة وإدارة المتجر والـ Dekont

- **اسم المتجر ولوحة الإدارة:** `SLAYY Admin`
- **الفرع الخاص بك (Git Branch):** `feat/admin-dashboard`
- **الوقت المستهدف:** ساعتان ونصف للتنفيذ + ساعة للتكامل والاختبار مع الفريق
- **المرجع المعماري الكامل:** `docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md`

---

## 1. مهمتك باختصار

أنت مسؤول عن بناء **لوحة تحكم الأدمن الشاملة (واجهة + APIs محمية بصلاحية `ADMIN`)** لإدارة المتجر بالكامل ومراجعة الطلبات وإيصالات التحويل البنكي:
1. **إدارة المنتجات والمقاسات والمخزون (`/admin/products` + `/api/admin/products`):**
   - عرض جدول المنتجات مع البحث والفلترة حسب القسم (`HOODIE | TEE | PANTS | SNEAKER`).
   - نموذج إضافة/تعديل منتج يشمل: رفع صورة المنتج مباشرة إلى `Firebase Cloud Storage` (`public/catalog/...`)، السعر، وإدارة مصفوفة المقاسات والمخزون (`sizes`: مثل `S, M, L, XL` للملابس أو `40..44` للأحذية).
   - حذف منتج (أو تعطيله `isActive: false` إذا كان مرتبطاً بطلبات سابقة لئلا ينكسر سجل الطلبات!).
2. **منشئ الإطلالات التفاعلي (`/admin/looks` + `/api/admin/looks`):**
   - إضافة/تعديل إطلالة (`Look`): رفع صورة العارض الكاملة إلى `Firebase Cloud Storage`، تحديد العنوان ونسبة خصم الحزمة (`bundleDiscountPct` افتراضياً `10%`).
   - **أداة وضع نقاط الـ `Pins` بالنقر المباشر على الصورة:** عندما ينقر الأدمن فوق الهودي أو البنطال أو الحذاء في صورة العارض، تحسب الواجهة تلقائياً `(pinX%, pinY%)` وتربط النقطة بالمنتج المختار من القائمة!
3. **إدارة الطلبات واعتماد إيصالات الـ `Dekont` (`/admin/orders` + `/api/admin/orders`):**
   - جدول الطلبات مع فلترة سريعة (`All` · `Waiting Dekont Review` · `Pending` · `Shipped`).
   - عرض تفاصيل الطلب وعنوان العميل ونافذة **معاينة إيصال الـ `Dekont`** (سواء كان صورة أو PDF).
   - أزرار التحكم الصارمة بحالة الدفع والطلب:
     - **`Approve Dekont`:** يحوّل `paymentStatus` إلى `"PAID"` و `orderStatus` إلى `"CONFIRMED"` بضغطة واحدة.
     - **`Reject Dekont`:** يحوّل `paymentStatus` إلى `"REJECTED"` مع رسالة سبب اختيارية `paymentNote`، مع **إبقاء `orderStatus = "PENDING"` والمخزون محجوزاً** حتى يرفع العميل إيصالاً بديلاً.
     - **تحديث حالة الشحن (`CONFIRMED → SHIPPED → DELIVERED`):** يمنع السيرفر شحن أي طلب `IBAN` ما لم تكن `paymentStatus === "PAID"` (`409 Conflict`).
     - **إلغاء الطلب (`CANCELLED`):** يعيد الكميات المحجوزة إلى `ProductVariant.stock` داخل `prisma.$transaction` **مرة واحدة فقط** بحماية الحقل `stockRestored`، ويحدّث وثيقة `order_tracking/{orderId}` في `Firestore` لتظهر التغييرات حياً على شاشة العميل أمام اللجنة!

---

## 2. حدود الملفات الصارمة (لمنع أي Merge Conflict مع زملائك)

### الملفات المملوكة لك فقط (أنشئ وعدّل فيها بحرية):
- `src/modules/catalog/catalog.schemas.ts`
- `src/modules/catalog/catalog.admin.ts` *(إنشاء/تعديل/حذف المنتجات والإطلالات)*
- `src/modules/catalog/__tests__/catalog.schemas.test.ts`
- `src/modules/orders/orders.admin.ts` *(منطق انتقال حالات الأدمن، اعتماد/رفض الديكونت، وإرجاع المخزون عند الإلغاء)*
- `src/modules/orders/__tests__/admin-order-transitions.test.ts`
- `src/modules/orders/components/AdminOrdersTable.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/page.tsx` *(ملخص إحصائيات سريع أو تحويل إلى `/admin/orders`)*
- `src/app/admin/products/page.tsx`
- `src/app/admin/looks/page.tsx`
- `src/app/admin/orders/page.tsx`
- `src/app/api/admin/products/route.ts`
- `src/app/api/admin/products/[id]/route.ts`
- `src/app/api/admin/looks/route.ts`
- `src/app/api/admin/looks/[id]/route.ts`
- `src/app/api/admin/orders/route.ts`
- `src/app/api/admin/orders/[id]/route.ts`

### ملفات ممنوع تعديلها (يملكها زملاؤك والليدر):
- لا تلمس `prisma/schema.prisma` أو `src/lib/*` أو `src/modules/auth/*` (يملكها الليدر — فقط استدعِ `requireAdmin(req)` و `uploadCatalogImage(file)`).
- لا تلمس مكونات المتجر العامة `/` أو `/shop` أو `src/modules/catalog/components/*` (يملكها العضو 1).
- لا تلمس `src/modules/cart/*` أو `orders.customer.ts` أو `/checkout` أو `/orders/[id]` (يملكها العضو 2 — فقط استدعِ `writeOrderTrackingMirror(order)` عند تحديث حالة الطلب).

---

## 3. العقود المشتركة وآلة انتقال الحالات (State Machine Contract)

في `src/modules/orders/orders.admin.ts`، صدّر الدالة النقية التالية واختبرها في `admin-order-transitions.test.ts`:

```ts
export type AdminOrderAction =
  | { action: "APPROVE_DEKONT" }
  | { action: "REJECT_DEKONT"; paymentNote?: string }
  | { action: "SET_STATUS"; orderStatus: "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED" };

export function computeAdminOrderTransition(
  current: {
    paymentMethod: "COD" | "IBAN";
    paymentStatus: "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
    orderStatus: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
    stockRestored: boolean;
  },
  update: AdminOrderAction
): {
  paymentStatus: "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
  orderStatus: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  paymentNote?: string | null;
  shouldRestoreStock: boolean;
};
```

وحساب إحداثيات النقر على صورة العارض في `/admin/looks`:
```ts
const rect = e.currentTarget.getBoundingClientRect();
const pinX = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10; // 0..100%
const pinY = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;  // 0..100%
```

---

## 4. قواعد الجودة والأمان الإلزامية

1. **حماية مسارات الأدمن في السيرفر والواجهة:** كل مسار تحت `/api/admin/*` يجب أن يبدأ بـ `await requireAdmin(req)` (يرجع `401` لغير المسجل و `403` لغير الأدمن)؛ لا تكتفِ أبداً بإخفاء الأزرار في الواجهة.
2. **التحقق الصارم بالـ Schemas:** جميع طلبات الإنشاء والتعديل تمر عبر `Zod .strict()` مع رفض أي حقول غريبة.
3. **سلامة سجلات الطلبات:** إذا حُذف منتج مرتبط بـ `OrderItem` سابق، حوّله تلقائياً إلى أرشفة (`isActive: false`) بدلاً من كسر قيد المفتاح الأجنبي في PostgreSQL.
4. **اختبارات إلزامية:** شغّل `catalog.schemas.test.ts` و `admin-order-transitions.test.ts` للتأكد من منع شحن طلب `IBAN` غير مدفوع ومنع إرجاع المخزون مرتين عند تكرار الإلغاء.

---

## 5. خطوات البدء والرفع (Git Workflow)

```bash
git pull origin main
git checkout -b feat/admin-dashboard

# أثناء العمل وبعد الانتهاء:
npx tsc --noEmit
npx vitest run src/modules/catalog/__tests__/catalog.schemas.test.ts src/modules/orders/__tests__/admin-order-transitions.test.ts
git add .
git commit -m "feat(admin): add products/variants CRUD, interactive look pin builder, and Dekont order management"
git push -u origin feat/admin-dashboard
```

---

## 6. برومبت جاهز لنسخه في وكيل الذكاء الاصطناعي لديك

```text
اقرأ أولاً ملف المواصفة docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md وملف مهامي docs/team/person-3-admin-dashboard.md بالكامل.
التزم حرفياً بقائمة الملفات المملوكة لي فقط ولا تعدّل أي ملف خارجها لتجنب التعارض مع زملائي.
نفّذ مهامي بمنهجية TDD و TypeScript strict (بدون any أو as أو !): ابدأ باختبارات catalog.schemas.test.ts و admin-order-transitions.test.ts، ثم ابنِ مسارات وواجهات لوحة الأدمن الكاملة لإدارة المنتجات والمقاسات ورفع الصور، أداة النقر على صورة العارض لوضع نقاط الـ Pins للإطلالات، ولوحة مراجعة واعتماد إيصالات الـ Dekont وتحديث حالات الطلب مع مزامنة Firestore.
```
