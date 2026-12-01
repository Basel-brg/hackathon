# ملف مهام العضو (1) — متجر SLAYY: واجهة المتجر التفاعلية والأنيميشن (Storefront & Motion)

- **اسم المتجر في الهيدر والشعار:** `SLAYY`
- **الفرع الخاص بك (Git Branch):** `feat/storefront-motion`
- **الوقت المستهدف:** ساعتان ونصف للتنفيذ + ساعة للتكامل والاختبار مع الفريق
- **المرجع المعماري الكامل:** `docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md`

---

## 1. مهمتك باختصار

أنت مسؤول عن بناء **واجهة المتجر الإبداعية بالكامل** بحيث تبهر لجنة التحكيم بصرياً وتعمل بسلاسة تامة على الديسكتوب والجوال (`360px` · `768px` · `1280px`):
1. **الصفحة الرئيسية `/` (`Try the Look`):**
   - عرض العارضين بإطلالات كاملة (`Looks`) في شريط أفقي قابل للسحب (`scroll-snap-type: x mandatory`). العارض النشط في المنتصف بكامل الحجم، والمجاورون بحجم أصغر وشفافية خفيفة.
   - نقاط دائرية نابضة (`+` / `VIEW`) موضوعة بدقة فوق ملابس العارض حسب إحداثيات `(pinX%, pinY%)`.
   - لوحة **`In this look`**: تظهر كقائمة يمنى ثابتة على الديسكتوب (`>= 1024px`)، وتتحول على الجوال إلى **درج سفلي قابل للسحب (`Bottom Sheet`)** عند الضغط على أي نقطة `+` أو الشريط السفلي.
   - زر **`Add full look to bag (Save 10%)`**: يفتح نافذة سريعة (`LookBundleModal`) تطلب من المتسوق اختيار مقاس متوفر لكل قطعة داخل الإطلالة قبل إضافتها للسلة كحزمة واحدة مربوطة بـ `lookBundleId`.
2. **صفحة المتجر والأقسام `/shop` (`Stage View ↔ Grid View`):**
   - شريط تبويبات للأقسام: `All` · `Hoodies` · `T-Shirts` · `Pants` · `Sneakers`.
   - **مفتاح تبديل فوري لطريقة العرض (`Interactive Stage ↔ Grid View`):** يتيح للعميل في أي لحظة عرض كل المنتجات كقائمة/شبكة عادية سريعة أو كعرض مسرحي متحرك:
     - **الأقسام `HOODIE` و `TEE` و `PANTS` في وضع `Stage View`:** تستخدم كلها **نفس المكوّن القابل لإعادة الاستخدام (`HangingRailStage.tsx`)** — حبل طويل ممتد أعلى الشاشة والقطع معلّقة عليه بشماعات، يتحرك بـ **السحب الأفقي (`Swipe` باللمس أو الماوس/التراكباد)** مع أنيميشن تأرجح بندولي خفيف (`pendulumSway` بزاوية `±4deg` من `top center`) عند استقرار القطعة في المنتصف.
     - **قسم `SNEAKER` في وضع `Stage View`:** يستخدم مكوّن **`FloatingSneakerStage.tsx`** — حذاء يطفو في المنتصف بظل أرضي ديناميكي، ويتبدل أيضاً بـ **السحب الأفقي المباشر (`Swipe` وليس بالأزرار فقط!)** مع شريط مصغّرات بالأسفل.
     - **وضع `Grid View` (أو عند اختيار تبويب `All`):** يعرض مكوّن **`ProductGridView.tsx`** كشبكة بطاقات أستوديو عادية نظيفة تعرض كل المنتجات مع فلترة سريعة.
3. **صفحة تفاصيل القطعة `/products/[slug]`** + مسارا القراءة العامة `GET /api/products` و `GET /api/looks`.

---

## 2. حدود الملفات الصارمة (لمنع أي Merge Conflict مع زملائك)

### الملفات المملوكة لك فقط (أنشئ وعدّل فيها بحرية):
- `src/modules/catalog/catalog.types.ts`
- `src/modules/catalog/catalog.public.ts` *(استعلامات القراءة العامة للمنتجات والإطلالات)*
- `src/modules/catalog/components/TryTheLookHero.tsx`
- `src/modules/catalog/components/LookBundleModal.tsx`
- `src/modules/catalog/components/HangingRailStage.tsx`
- `src/modules/catalog/components/FloatingSneakerStage.tsx`
- `src/modules/catalog/components/ProductGridView.tsx`
- `src/modules/catalog/components/CatalogExplorer.tsx`
- `src/modules/catalog/__tests__/CatalogExplorer.test.tsx`
- `src/app/page.tsx`
- `src/app/shop/page.tsx`
- `src/app/products/[slug]/page.tsx`
- `src/app/api/products/route.ts`
- `src/app/api/looks/route.ts`

### ملفات ممنوع تعديلها (يملكها زملاؤك والليدر):
- لا تلمس `prisma/schema.prisma` أو `src/lib/*` (يملكها الليدر).
- لا تلمس `src/modules/cart/*` أو `src/modules/orders/*` أو `/checkout` أو `/account` أو `/orders` (يملكها العضو 2 — فقط استدعِ `useCart()` التي يوفرها).
- لا تلمس `src/app/admin/*` أو `src/app/api/admin/*` (يملكها العضو 3).

---

## 3. العقود المشتركة (Shared Types & Interfaces)

اعتمد هذه الأنواع حرفياً في `src/modules/catalog/catalog.types.ts` حتى تركب مع سلة العضو (2) ولوحة العضو (3) من أول مرة:

```ts
export type Category = "HOODIE" | "TEE" | "PANTS" | "SNEAKER";

export interface VariantDto {
  id: string;
  size: string;
  stock: number;
}

export interface ProductDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Category;
  priceCents: number;
  imageUrl: string;
  secondaryImageUrls: string[];
  variants: VariantDto[];
}

export interface LookItemDto {
  id: string;
  pinX: number; // 0..100 percentage from left
  pinY: number; // 0..100 percentage from top
  sortOrder: number;
  product: ProductDto;
}

export interface LookDto {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  modelImageUrl: string;
  bundleDiscountPct: number; // e.g. 10
  items: LookItemDto[];
}
```

وعند الإضافة للسلة عبر `useCart()` من `src/modules/cart/CartProvider.tsx`:
```ts
// دالة إضافة قطعة مفردة:
addItem({
  variantId: string,
  productId: string,
  name: string,
  imageUrl: string,
  size: string,
  unitPriceCents: number,
  quantity: number,
  lookBundleId?: string,
});

// أو إضافة طقم الإطلالة الكامل دفعة واحدة:
addLookBundle(lookId: string, items: CartLineInput[]);
```

---

## 4. قواعد الجودة والتصميم الإلزامية

1. **دمج الصور تلقائياً:** أضف كلاس `mix-blend-multiply` على صور الهوديز والتيشيرتات والبناطيل والأحذية فوق خلفية `#F8F7F4` حتى لا يظهر أي إطار مستطيل أبيض حول القطعة المعلقة أو الحذاء.
2. **الحالات الأربع وإمكانية الوصول:** كل شاشة تجلب بيانات تعالج حالات `Loading` و `Error + Retry` و `Empty` و `Success`؛ والمقاسات التي مخزونها `stock === 0` تكون معطّلة (`disabled`).
3. **صرامة TypeScript:** ممنوع `any` أو `as` غير المحققة أو `!`، ويسار `&&` في JSX دائماً قيمة منطقية (`items.length > 0 && ...`).
4. **اختبار المكوّن الإلزامي:** اكتب وشغّل اختبار `src/modules/catalog/__tests__/CatalogExplorer.test.tsx` للتأكد من عمل التبديل بين `Stage View` و `Grid View` وتعطيل المقاسات النافدة وعدم الانهيار عند فراغ القسم.

---

## 5. خطوات البدء والرفع (Git Workflow)

```bash
git pull origin main
git checkout -b feat/storefront-motion

# أثناء العمل وبعد الانتهاء:
npx tsc --noEmit
npx vitest run src/modules/catalog/__tests__/CatalogExplorer.test.tsx
git add .
git commit -m "feat(storefront): add Try the Look hero, swipe hanging rail, sneaker stage, and grid toggle"
git push -u origin feat/storefront-motion
```

---

## 6. برومبت جاهز لنسخه في وكيل الذكاء الاصطناعي لديك

```text
اقرأ أولاً ملف المواصفة docs/superpowers/specs/2026-12-01-try-the-look-ecommerce-design.md وملف مهامي docs/team/person-1-storefront-and-motion.md بالكامل.
التزم حرفياً بقائمة الملفات المملوكة لي فقط ولا تعدّل أي ملف خارجها لتجنب التعارض مع زملائي.
نفّذ مهامي خطوة بخطوة بـ TypeScript strict (بدون any أو as أو !)، وابدأ بكتابة اختبار CatalogExplorer.test.tsx ثم بناء المكونات والصفحات المطلوبة مع دعم السحب الأفقي (Swipe scroll-snap) على الديسكتوب والجوال ومفتاح التبديل إلى Grid View.
```
