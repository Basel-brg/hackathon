# ملف مهام العضو (2) — متجر SLAYY: السلة، الدفع (COD / IBAN + Dekont)، حساب العميل والتتبع الحي

- **اسم المتجر وبادئة أرقام الطلبات:** `SLAYY` (أرقام الطلبات بصيغة `SLY-1001`)
- **الفرع الخاص بك (Git Branch):** `feat/customer-checkout-tracking`
- **الوقت المستهدف:** ساعتان ونصف للتنفيذ + ساعة للتكامل والاختبار مع الفريق
- **المرجع المعماري الكامل:** `docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md`

---

## 1. مهمتك باختصار

أنت مسؤول عن **رحلة العميل الشرائية وحسابه والمنطق الذري للطلبات من البداية للنهاية**:
1. **السلة (`CartProvider` & `CartDrawer`):**
   - حفظ عناصر السلة في `localStorage` مع دعم القطع المفردة وحزم الإطلالات الكاملة (`lookBundleId` مع معاينة خصم الحزمة `10%` عندما تكتمل قطع الإطلالة).
2. **تسجيل الدخول وحساب العميل (`/login` & `/account`):**
   - تسجيل الدخول وإنشاء الحساب بالبريد وكلمة المرور + زر تسجيل الدخول بحساب **Google** عبر `Firebase Auth`، ثم استدعاء `POST /api/auth/sync` لمزامنة المستخدم في قاعدة `Neon`.
   - صفحة `/account` تعرض بيانات العميل وسجل طلباته مع حالة كل طلب ورابط مباشر لتتبع الطلب.
3. **صفحة إتمام الطلب `/checkout` (`COD` + `IBAN & Dekont`):**
   - نموذج عنوان الشحن محكوم بـ `react-hook-form` + `Zod`.
   - خيارا الدفع:
     - **الدفع عند الاستلام (`COD`):** ينشئ الطلب مباشرة بحالة دفع `PENDING_COD`.
     - **تحويل بنكي (`IBAN`):** يعرض رقم الـ `IBAN` واسم المستفيد (`NEXT_PUBLIC_STORE_IBAN` / `NEXT_PUBLIC_STORE_HOLDER`) مع زر نسخ فوري، ويُلزم العميل برفع ملف إيصال التحويل (**`Dekont`** — صورة أو PDF بحد أقصى `5MB`) على `Firebase Cloud Storage` (`private/dekonts/{firebaseUid}/...`) قبل إرسال الطلب بحالة `WAITING_REVIEW`.
4. **الـ API الذري للطلبات (`POST /api/orders` + `GET /api/orders/my` + `GET/PATCH /api/orders/[id]`):**
   - داخل `prisma.$transaction`: تجميع الكميات المطلوبة لكل `variantId` (حتى لو تكرر المقاس في سطر مفرد وسطر حزمة!)، التحقق من توفر المخزون (`409 Conflict` إن نفد)، إعادة حساب الأسعار من قاعدة البيانات (عدم الوثوق بأي سعر من المتصفح)، تطبيق خصم الحزمة **فقط إذا وُجدت كل قطع الإطلالة النشطة معاً**، وخصم المخزون ذرياً.
   - كتابة وثيقة التتبع في `Firestore` تحت `order_tracking/{orderId}` عبر `tracking-mirror.ts`.
5. **صفحة التتبع اللحظي `/orders/[id]` (`Real-Time Order Tracking`):**
   - تستمع لوثيقة `order_tracking/{orderId}` عبر **`onSnapshot`** بحيث تتحدث حالة الطلب (`PENDING → CONFIRMED → SHIPPED → DELIVERED / CANCELLED`) وحالة الـ `Dekont` أمام اللجنة **في نفس اللحظة بدون Refresh**!
   - إذا رفض الأدمن الإيصال (`paymentStatus === "REJECTED"`)، يظهر للعميل تنبيه واضح مع نموذج **إعادة رفع `Dekont` جديد** يضرب `PATCH /api/orders/[id]/dekont` ويعيد الحالة إلى `WAITING_REVIEW`.

---

## 2. حدود الملفات الصارمة (لمنع أي Merge Conflict مع زملائك)

### الملفات المملوكة لك فقط (أنشئ وعدّل فيها بحرية):
- `src/modules/cart/cart.types.ts`
- `src/modules/cart/cart.logic.ts`
- `src/modules/cart/CartProvider.tsx`
- `src/modules/cart/CartDrawer.tsx`
- `src/modules/cart/__tests__/cart.logic.test.ts`
- `src/modules/orders/orders.types.ts`
- `src/modules/orders/orders.schemas.ts`
- `src/modules/orders/orders.pricing.ts`
- `src/modules/orders/orders.customer.ts` *(إنشاء الطلب، جلب طلبات العميل، إعادة رفع الديكونت، إلغاء العميل لطلبه المعلق)*
- `src/modules/orders/tracking-mirror.ts`
- `src/modules/orders/__tests__/orders.pricing.test.ts`
- `src/modules/orders/components/CheckoutForm.tsx`
- `src/modules/orders/components/OrderTrackingLive.tsx`
- `src/app/login/page.tsx`
- `src/app/checkout/page.tsx`
- `src/app/account/page.tsx`
- `src/app/orders/[id]/page.tsx`
- `src/app/api/orders/route.ts`
- `src/app/api/orders/[id]/route.ts`
- `src/app/api/orders/[id]/dekont/route.ts`

### ملفات ممنوع تعديلها (يملكها زملاؤك والليدر):
- لا تلمس `prisma/schema.prisma` أو `src/lib/*` أو `src/modules/auth/*` (يملكها الليدر).
- لا تلمس `src/modules/catalog/*` أو `/` أو `/shop` أو `/products/*` (يملكها العضو 1).
- لا تلمس `src/app/admin/*` أو `src/app/api/admin/*` أو `src/modules/orders/orders.admin.ts` (يملكها العضو 3).

---

## 3. العقود المشتركة (Shared Types & Interfaces)

احرص على تصدير هذه الواجهة من `CartProvider.tsx` ليستخدمها العضو (1) بسلاسة:

```ts
export interface CartLine {
  variantId: string;
  productId: string;
  name: string;
  imageUrl: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
  lookBundleId?: string;
}

export interface CartContextValue {
  lines: CartLine[];
  addItem: (line: CartLine) => void;
  addLookBundle: (lookId: string, items: CartLine[]) => void;
  removeItem: (variantId: string, lookBundleId?: string) => void;
  updateQty: (variantId: string, quantity: number, lookBundleId?: string) => void;
  clearCart: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}
```

وشكل وثيقة التتبع المشتركة في Firestore (`order_tracking/{orderId}`) التي يكتبها `writeOrderTrackingMirror(order)` ويحدثها أيضاً العضو (3) عند اعتماد الأدمن:
```ts
export interface OrderTrackingMirrorDoc {
  orderId: string;
  orderNumber: string;
  firebaseUid: string;
  orderStatus: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  paymentMethod: "COD" | "IBAN";
  paymentStatus: "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
  paymentNote: string | null;
  updatedAt: string; // ISO timestamp
}
```

---

## 4. قواعد الجودة والأمان الإلزامية

1. **منع ثغرات `BOLA` والتلاعب بالأسعار:**
   - في `GET /api/orders/[id]` و `PATCH /api/orders/[id]/dekont`: تحقق دائماً أن `order.userId === currentUser.id`، وإلا أرجع `404 Not Found`.
   - في `POST /api/orders`: استخدم `Zod .strict()` واستهلك `parsed.data` فقط، ولا تثق بأي سعر أو نسبة خصم يرسلها العميل.
2. **حالات الاختبار الحرجة (إلزامية في `orders.pricing.test.ts` و `cart.logic.test.ts`):**
   - تطبيق خصم `10%` عند اكتمال كل قطع الإطلالة، وتطبيق خصم `0%` إذا حذف العميل قطعة من الإطلالة قبل الدفع.
   - جمع الكميات لنفس `variantId` عبر أسطر السلة المختلفة ورمي `409` إذا تجاوز المجموع المخزون المتاح.
   - رفض طلب `IBAN` بدون `dekontUrl` صالح.

---

## 5. خطوات البدء والرفع (Git Workflow)

```bash
git pull origin main
git checkout -b feat/customer-checkout-tracking

# أثناء العمل وبعد الانتهاء:
npx tsc --noEmit
npx vitest run src/modules/cart/__tests__/cart.logic.test.ts src/modules/orders/__tests__/orders.pricing.test.ts
git add .
git commit -m "feat(checkout): add cart, COD/IBAN Dekont checkout, account, and live order tracking"
git push -u origin feat/customer-checkout-tracking
```

---

## 6. برومبت جاهز لنسخه في وكيل الذكاء الاصطناعي لديك

```text
اقرأ أولاً ملف المواصفة docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md وملف مهامي docs/team/person-2-checkout-and-tracking.md بالكامل.
التزم حرفياً بقائمة الملفات المملوكة لي فقط ولا تعدّل أي ملف خارجها لتجنب التعارض مع زملائي.
نفّذ مهامي بمنهجية TDD و TypeScript strict (بدون any أو as أو !): ابدأ باختبارات cart.logic.test.ts و orders.pricing.test.ts ثم ابنِ السلة، الدفع بالكاش أو الـ IBAN مع رفع إيصال Dekont إلى Firebase Storage، معاملة خصم المخزون الذرية في Prisma، وصفحة تتبع الطلب الحية عبر Firestore onSnapshot.
```
