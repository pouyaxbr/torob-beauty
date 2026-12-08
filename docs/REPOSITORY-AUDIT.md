# ممیزی ریپازیتوری و گذار از اسپورت

مبنای بررسی، درخت فایل‌های نسخهٔ بیوتی ۰.۳.۰ و تغییرات همین بسته است. مسیر، محتوای فایل‌های متنی و ارجاع‌های ورزشی جستجو شدند. مسیرهای حساس رزرو، نمونه‌خوانی، انتقال، ذخیره، هویت و نمایش با خواندن کد و تست مربوط بررسی شدند. شاخص پایین پوشش فایل‌به‌فایل است و شمار تطابق واژگانی گزارش می‌دهد. صفر در آن، اثبات نبود وابستگی تاریخی در زمان اجرا نیست.

## تغییرهایی که انجام شد

- نشان‌های اجرایی ترب بیوتی از مستندات به [دارایی برند](../src/assets/brand) رفتند. آیکن راکت و مجوزش در [دارایی رابط ورزشی](../src/assets/sport) کنار هم قرار گرفتند.
- سه پیش‌نمایش لوگو و فایل‌های مرتبط به [آرشیو طراحی](archive/design) منتقل شدند. [نشان‌های ورزشی بایگانی‌شده](assets/legacy-sport) و منبع پژوهش برای مرور حفظ شدند.
- تبدیل ارقام و تولید شناسهٔ درخواست به [ابزارهای مشترک](../src/lib/shared) منتقل شدند. این فایل‌ها رفتار ورزشی یا زیبایی ندارند.
- برچسب آزمایشگاه لودر پنل، نام جایگزین نویسندهٔ نظر و شناسهٔ درخواست‌دهندهٔ سرویس نشانی‌خوانی عمومی شدند.

## ردپاهایی که اثر اجرایی دارند

| مرز | مسیر و تابع یا مقدار | تصمیم |
| --- | --- | --- |
| ورودی ساخت و استقرار | [کانفیگ Next](../next.config.ts) و [تنظیمات محیط](../.env.example). مقدار `SITE_MODE=sport` در پروژهٔ ترب بیوتی | قرارداد استقرار باقی می‌ماند. اول مقدار جدید را همزمان با نام قبلی بپذیر و سپس محیط‌ها را تغییر بده |
| مسیرهای عبور میان سرویس‌ها | [Route Handlerها](../src/app/api)، به‌ویژه `/api/club-checkout`، `/api/club-handoff` و `/api/club-entry` | نام بیرونی در لینک و کد کلاینت و تست مصرف می‌شود. در جابه‌جایی، endpoint سازگار و مدت گذار تعریف شود |
| قرارداد ظرفیت | [توابع نوبت زیبایی](../src/lib/beauty/appointments.ts) و [موجودی مشترک](../src/lib/sport/demo-inventory.ts). `beautyResource`، `beautySlots`، `scheduleKey` و `managedSlots` | `courtId` در هستهٔ قدیمی کلید منبع است. در بیوتی به شناسهٔ متخصص و خدمت نگاشت می‌شود. تغییر نام باید رزروهای موجود و کاربرهای قدیمی را پوشش دهد |
| ذخیره و تراکنش | [createInventoryStore](../src/lib/server/inventory-store.ts)، [حساب‌ها](../src/lib/server/mixin-accounts.ts). جدول‌های `sport_demo_inventory` و `sport_demo_inventory_requests` | migrations سازگار، read/write در دورهٔ گذار و اعتبارسنجی رکوردهای قدیمی پیش از rename |
| جداسازی داده | [scopedInventory](../src/lib/sport/mixin-model.ts)، [createInventoryService](../src/lib/server/inventory-service.ts) و [تست](../tests/shared-inventory.test.mjs) | قرارداد ورودی داده و دسترسی مالک حساس‌اند. استخراج داخلی پس از تست محدوده انجام شود |
| نشست، سفارش و تصاویر | [نشست بازدیدکننده](../src/lib/server/visitor-session.ts)، [فایل تصاویر](../src/lib/server/court-images.ts)، [تحویل](../src/lib/server/club-handoff.ts) | کوکی `sport_demo_visitor`، حساب دمو و مسیر رسانه روی داده یا نشست جاری اثر دارند. برای تغییر، alias، پاک‌سازی نسخهٔ قبلی در زمان مقرر و تست لینک لازم است |
| ویژوال | [کامپوننت‌های قبلی و مشترک](../src/components/sport). تقویم، نقشه، بازهٔ قیمت، لودر، ریبون و فوتر مصرف‌کنندگانی در بیوتی دارند | ابتدا مؤلفهٔ واقعاً عمومی را با تست responsive و snapshot تصویری استخراج کن. CSS hook قدیمی را در همان PR جداگانه بررسی کن |
| نقشه و منطقه | [location](../src/lib/sport/location.ts)، [neighborhoods](../src/lib/sport/neighborhoods.ts) و [دادهٔ تهران](../src/lib/sport/data) | مستقل از دامنه‌اند و نام پوشه سابقهٔ پروژه است. انتقال بعد از شمارش مصرف‌کننده‌های SSR و scripts انجام شود |
| کراولر و پژوهش | [کراولر ورزشی](../src/lib/crawler)، [کراولر زیبایی](../src/lib/beauty-crawler)، [اسکریپت‌ها](../scripts)، [گزارش پژوهش](data) | جداسازی بین adapterهای واقعی دو بازار. تغییر هویت ربات یا مسیر CLI بر قرارداد منبع و تولید مجدد گزارش اثر دارد |
| آزمایشگاه | [سایت‌های lab](../src/app/lab) و [نمونه پنل ورزشی](../src/components/mixin/admin.tsx) | صفحات نمونه به‌عنوان ابزار بررسی قدیمی دیده شوند. جابه‌جایی یا حذف پس از بررسی لینک‌های دمو |
| نصب و ساخت | [وابستگی‌ها](../package-lock.json)، [فهرست ignore](../.gitignore)، [.vercelignore](../.vercelignore) و [CI](../.github/workflows/check.yml) | فایل‌های تولیدی با نصب یا build بازسازی می‌شوند. تغییر لازم روی manifest یا منبع انجام شود |

ترتیب مهاجرت پیشنهادی **فهرست مصرف‌کننده‌ها ← alias و مهاجرت افزایشی ← تست روی دادهٔ نماینده ← استقرار دو سازگار ← بررسی مصرف قدیمی ← حذف نام قبلی** است. تغییر مسیر قدیمی و schema را در یک PR بزرگ همزمان انجام نده.

## پوشش فهرست

جستجو شامل شکل‌های sport، court، club و venue و عبارت‌های متداول فارسی بود. تعدادها شامل نام مسیر و محتوای خواندنی‌اند. فایل داده، lockfile و سند می‌توانند تطابق تاریخی یا بخشی از کلمه داشته باشند. فایل‌های باینری از روی نام و ارجاع معرفی می‌شوند. محتوای صفحهٔ Opportunity Mapping جداگانه بصری خوانده شد. `node_modules`، `.next`، `.git`، فایل‌های محیط و دادهٔ خصوصی `work` در فهرست منبع نسخه‌دار نیستند.

<details>
<summary>.github <bdi>(1)</bdi></summary>

- [`.github/workflows/check.yml`](../.github/workflows/check.yml) · ۰

</details>

<details>
<summary>database <bdi>(1)</bdi></summary>

- [`database/migrations/202611240001_deployment_probe.sql`](../database/migrations/202611240001_deployment_probe.sql) · ۱

</details>

<details>
<summary>docs <bdi>(13)</bdi></summary>

- [`docs/BEAUTY-DATA.md`](../docs/BEAUTY-DATA.md) · ۰
- [`docs/BEAUTY-SERVICES.md`](../docs/BEAUTY-SERVICES.md) · ۰
- [`docs/DEMO.md`](../docs/DEMO.md) · ۰
- [`docs/DESIGN.md`](../docs/DESIGN.md) · ۷
- [`docs/Opportunity Mapping.pdf`](../docs/Opportunity%20Mapping.pdf) · باینری
- [`docs/PRD-BEAUTY.md`](../docs/PRD-BEAUTY.md) · ۷
- [`docs/PRD.md`](../docs/PRD.md) · ۱۰
- [`docs/RELEASES.md`](../docs/RELEASES.md) · ۲
- [`docs/TECHNICAL-GUIDE.md`](../docs/TECHNICAL-GUIDE.md) · ۴
- [`docs/project-backbone.pdf`](../docs/project-backbone.pdf) · باینری
- [`docs/ui-kit.html`](../docs/ui-kit.html) · ۱
- [`docs/wireframes.html`](../docs/wireframes.html) · ۰

</details>

<details>
<summary>docs/archive <bdi>(41)</bdi></summary>

- [`docs/archive/design/assets/beauty-concepts/01-mirror.svg`](../docs/archive/design/assets/beauty-concepts/01-mirror.svg) · ۱
- [`docs/archive/design/assets/beauty-concepts/02-bloom.svg`](../docs/archive/design/assets/beauty-concepts/02-bloom.svg) · ۱
- [`docs/archive/design/assets/beauty-concepts/03-silk.svg`](../docs/archive/design/assets/beauty-concepts/03-silk.svg) · ۱
- [`docs/archive/design/assets/beauty-concepts/04-gaze.svg`](../docs/archive/design/assets/beauty-concepts/04-gaze.svg) · ۱
- [`docs/archive/design/assets/beauty-concepts/05-be.svg`](../docs/archive/design/assets/beauty-concepts/05-be.svg) · ۱
- [`docs/archive/design/assets/beauty-concepts/comparison.png`](../docs/archive/design/assets/beauty-concepts/comparison.png) · باینری
- [`docs/archive/design/assets/beauty-minimal/01-outline.svg`](../docs/archive/design/assets/beauty-minimal/01-outline.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/02-crescent.svg`](../docs/archive/design/assets/beauty-minimal/02-crescent.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/03-wave.svg`](../docs/archive/design/assets/beauty-minimal/03-wave.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/04-downward.svg`](../docs/archive/design/assets/beauty-minimal/04-downward.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/05-three-quarter.svg`](../docs/archive/design/assets/beauty-minimal/05-three-quarter.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/06-open-arc.svg`](../docs/archive/design/assets/beauty-minimal/06-open-arc.svg) · ۰
- [`docs/archive/design/assets/beauty-minimal/comparison.png`](../docs/archive/design/assets/beauty-minimal/comparison.png) · باینری
- [`docs/archive/design/assets/beauty-skill-round/a-contour-color.svg`](../docs/archive/design/assets/beauty-skill-round/a-contour-color.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/a-contour-v1.svg`](../docs/archive/design/assets/beauty-skill-round/a-contour-v1.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/a-contour-v2.svg`](../docs/archive/design/assets/beauty-skill-round/a-contour-v2.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/b-silk-color.svg`](../docs/archive/design/assets/beauty-skill-round/b-silk-color.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/b-silk-v1.svg`](../docs/archive/design/assets/beauty-skill-round/b-silk-v1.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/b-silk-v2.svg`](../docs/archive/design/assets/beauty-skill-round/b-silk-v2.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/c-reflection-color.svg`](../docs/archive/design/assets/beauty-skill-round/c-reflection-color.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/c-reflection-v1.svg`](../docs/archive/design/assets/beauty-skill-round/c-reflection-v1.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/c-reflection-v2.svg`](../docs/archive/design/assets/beauty-skill-round/c-reflection-v2.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/comparison.png`](../docs/archive/design/assets/beauty-skill-round/comparison.png) · باینری
- [`docs/archive/design/assets/beauty-skill-round/concepts-v1.png`](../docs/archive/design/assets/beauty-skill-round/concepts-v1.png) · باینری
- [`docs/archive/design/assets/beauty-skill-round/concepts-v1.svg`](../docs/archive/design/assets/beauty-skill-round/concepts-v1.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/concepts-v2.png`](../docs/archive/design/assets/beauty-skill-round/concepts-v2.png) · باینری
- [`docs/archive/design/assets/beauty-skill-round/concepts-v2.svg`](../docs/archive/design/assets/beauty-skill-round/concepts-v2.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/d-fold-color.svg`](../docs/archive/design/assets/beauty-skill-round/d-fold-color.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/d-fold-v1.svg`](../docs/archive/design/assets/beauty-skill-round/d-fold-v1.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/d-fold-v2.svg`](../docs/archive/design/assets/beauty-skill-round/d-fold-v2.svg) · ۰
- [`docs/archive/design/assets/beauty-skill-round/test-v1.html`](../docs/archive/design/assets/beauty-skill-round/test-v1.html) · ۰
- [`docs/archive/design/assets/beauty-skill-round/test-v2.html`](../docs/archive/design/assets/beauty-skill-round/test-v2.html) · ۰
- [`docs/archive/design/assets/beauty-tb/01-ligature.svg`](../docs/archive/design/assets/beauty-tb/01-ligature.svg) · ۰
- [`docs/archive/design/assets/beauty-tb/02-brow.svg`](../docs/archive/design/assets/beauty-tb/02-brow.svg) · ۰
- [`docs/archive/design/assets/beauty-tb/03-continuous.svg`](../docs/archive/design/assets/beauty-tb/03-continuous.svg) · ۰
- [`docs/archive/design/assets/beauty-tb/04-architect.svg`](../docs/archive/design/assets/beauty-tb/04-architect.svg) · ۰
- [`docs/archive/design/assets/beauty-tb/05-interlock.svg`](../docs/archive/design/assets/beauty-tb/05-interlock.svg) · ۰
- [`docs/archive/design/assets/beauty-tb/comparison.png`](../docs/archive/design/assets/beauty-tb/comparison.png) · باینری
- [`docs/archive/design/beauty-logo-options.html`](../docs/archive/design/beauty-logo-options.html) · ۰
- [`docs/archive/design/beauty-minimal-options.html`](../docs/archive/design/beauty-minimal-options.html) · ۰
- [`docs/archive/design/beauty-tb-options.html`](../docs/archive/design/beauty-tb-options.html) · ۰

</details>

<details>
<summary>docs/assets <bdi>(5)</bdi></summary>

- [`docs/assets/diagrams/opportunity-beauty-health.svg`](../docs/assets/diagrams/opportunity-beauty-health.svg) · ۰
- [`docs/assets/diagrams/opportunity-mapping.svg`](../docs/assets/diagrams/opportunity-mapping.svg) · ۰
- [`docs/assets/legacy-sport/torob-sport-mono.svg`](../docs/assets/legacy-sport/torob-sport-mono.svg) · ۵
- [`docs/assets/legacy-sport/torob-sport.svg`](../docs/assets/legacy-sport/torob-sport.svg) · ۵
- [`docs/assets/torob-beauty-preview.png`](../docs/assets/torob-beauty-preview.png) · باینری

</details>

<details>
<summary>docs/data <bdi>(10)</bdi></summary>

- [`docs/data/alo-varzesh-audit.html`](../docs/data/alo-varzesh-audit.html) · ۱۴۷۹
- [`docs/data/alo-varzesh-audit.json`](../docs/data/alo-varzesh-audit.json) · ۱۴۳۵
- [`docs/data/beauty-catalog-2026-12-07.json`](../docs/data/beauty-catalog-2026-12-07.json) · ۰
- [`docs/data/beauty-source-audit-2026-12-06.json`](../docs/data/beauty-source-audit-2026-12-06.json) · ۰
- [`docs/data/beauty-source-pilot-2026-12-06.json`](../docs/data/beauty-source-pilot-2026-12-06.json) · ۰
- [`docs/data/car-public-audit-2026-11-03.json`](../docs/data/car-public-audit-2026-11-03.json) · ۱
- [`docs/data/car-shortlist-exercise-2026-11-03.json`](../docs/data/car-shortlist-exercise-2026-11-03.json) · ۰
- [`docs/data/demand-proxy-2026-11-17.json`](../docs/data/demand-proxy-2026-11-17.json) · ۴۶
- [`docs/data/market-selection.json`](../docs/data/market-selection.json) · ۱۰۰
- [`docs/data/tehran-sports-venues.xlsx`](../docs/data/tehran-sports-venues.xlsx) · باینری

</details>

<details>
<summary>public/fonts <bdi>(2)</bdi></summary>

- [`public/fonts/Vazirmatn-FD-Regular.woff2`](../public/fonts/Vazirmatn-FD-Regular.woff2) · باینری
- [`public/fonts/Vazirmatn-LICENSE.txt`](../public/fonts/Vazirmatn-LICENSE.txt) · ۰

</details>

<details>
<summary>public/icons <bdi>(28)</bdi></summary>

- [`public/icons/beauty/LICENSE.txt`](../public/icons/beauty/LICENSE.txt) · ۰
- [`public/icons/beauty/README.md`](../public/icons/beauty/README.md) · ۰
- [`public/icons/beauty/drop.svg`](../public/icons/beauty/drop.svg) · ۰
- [`public/icons/beauty/eye-closed.svg`](../public/icons/beauty/eye-closed.svg) · ۰
- [`public/icons/beauty/eye.svg`](../public/icons/beauty/eye.svg) · ۰
- [`public/icons/beauty/flower-lotus.svg`](../public/icons/beauty/flower-lotus.svg) · ۰
- [`public/icons/beauty/footprints.svg`](../public/icons/beauty/footprints.svg) · ۰
- [`public/icons/beauty/hair-dryer.svg`](../public/icons/beauty/hair-dryer.svg) · ۰
- [`public/icons/beauty/hand-heart.svg`](../public/icons/beauty/hand-heart.svg) · ۰
- [`public/icons/beauty/hand.svg`](../public/icons/beauty/hand.svg) · ۰
- [`public/icons/beauty/healthicons/LICENSE`](../public/icons/beauty/healthicons/LICENSE) · ۰
- [`public/icons/beauty/healthicons/README.md`](../public/icons/beauty/healthicons/README.md) · ۰
- [`public/icons/beauty/healthicons/foot.svg`](../public/icons/beauty/healthicons/foot.svg) · ۰
- [`public/icons/beauty/healthicons/head.svg`](../public/icons/beauty/healthicons/head.svg) · ۰
- [`public/icons/beauty/iconpark/LICENSE`](../public/icons/beauty/iconpark/LICENSE) · ۰
- [`public/icons/beauty/iconpark/README.md`](../public/icons/beauty/iconpark/README.md) · ۰
- [`public/icons/beauty/iconpark/beauty.svg`](../public/icons/beauty/iconpark/beauty.svg) · ۰
- [`public/icons/beauty/iconpark/eyebrow.svg`](../public/icons/beauty/iconpark/eyebrow.svg) · ۰
- [`public/icons/beauty/iconpark/face-powder.svg`](../public/icons/beauty/iconpark/face-powder.svg) · ۰
- [`public/icons/beauty/iconpark/facial-mask.svg`](../public/icons/beauty/iconpark/facial-mask.svg) · ۰
- [`public/icons/beauty/iconpark/fingernail.svg`](../public/icons/beauty/iconpark/fingernail.svg) · ۰
- [`public/icons/beauty/iconpark/foot.svg`](../public/icons/beauty/iconpark/foot.svg) · ۰
- [`public/icons/beauty/iconpark/lipstick.svg`](../public/icons/beauty/iconpark/lipstick.svg) · ۰
- [`public/icons/beauty/iconpark/nail-polish.svg`](../public/icons/beauty/iconpark/nail-polish.svg) · ۰
- [`public/icons/beauty/paint-brush.svg`](../public/icons/beauty/paint-brush.svg) · ۰
- [`public/icons/beauty/scissors.svg`](../public/icons/beauty/scissors.svg) · ۰
- [`public/icons/beauty/smiley.svg`](../public/icons/beauty/smiley.svg) · ۰
- [`public/icons/beauty/syringe.svg`](../public/icons/beauty/syringe.svg) · ۰

</details>

<details>
<summary>scripts <bdi>(12)</bdi></summary>

- [`scripts/audit-alo-varzesh.mjs`](../scripts/audit-alo-varzesh.mjs) · ۴۰
- [`scripts/check-deployment.mjs`](../scripts/check-deployment.mjs) · ۱۰
- [`scripts/crawl-beauty.mjs`](../scripts/crawl-beauty.mjs) · ۰
- [`scripts/crawl-sources.mjs`](../scripts/crawl-sources.mjs) · ۰
- [`scripts/crawl-worker.mjs`](../scripts/crawl-worker.mjs) · ۱
- [`scripts/dev-design.mjs`](../scripts/dev-design.mjs) · ۱
- [`scripts/export-beauty-catalog.mjs`](../scripts/export-beauty-catalog.mjs) · ۰
- [`scripts/inspect-crawler.mjs`](../scripts/inspect-crawler.mjs) · ۰
- [`scripts/inventory-server.mjs`](../scripts/inventory-server.mjs) · ۰
- [`scripts/local-inventory-config.mjs`](../scripts/local-inventory-config.mjs) · ۰
- [`scripts/render-crawler-audit.mjs`](../scripts/render-crawler-audit.mjs) · ۹۶
- [`scripts/render-technical-guide.py`](../scripts/render-technical-guide.py) · ۰

</details>

<details>
<summary>src/app <bdi>(51)</bdi></summary>

- [`src/app/api/admin/slots/route.ts`](../src/app/api/admin/slots/route.ts) · ۰
- [`src/app/api/beauty-catalog/route.ts`](../src/app/api/beauty-catalog/route.ts) · ۵
- [`src/app/api/club-account/route.ts`](../src/app/api/club-account/route.ts) · ۱
- [`src/app/api/club-checkout/route.ts`](../src/app/api/club-checkout/route.ts) · ۱
- [`src/app/api/club-discount/route.ts`](../src/app/api/club-discount/route.ts) · ۱
- [`src/app/api/club-entry/route.ts`](../src/app/api/club-entry/route.ts) · ۱
- [`src/app/api/club-handoff/route.ts`](../src/app/api/club-handoff/route.ts) · ۲
- [`src/app/api/club-reviews/route.ts`](../src/app/api/club-reviews/route.ts) · ۳
- [`src/app/api/crawl/route.ts`](../src/app/api/crawl/route.ts) · ۰
- [`src/app/api/crawler-inspect/route.ts`](../src/app/api/crawler-inspect/route.ts) · ۱
- [`src/app/api/demo-payment/route.ts`](../src/app/api/demo-payment/route.ts) · ۰
- [`src/app/api/equipment/route.ts`](../src/app/api/equipment/route.ts) · ۶
- [`src/app/api/health/route.ts`](../src/app/api/health/route.ts) · ۰
- [`src/app/api/inventory/route.ts`](../src/app/api/inventory/route.ts) · ۱۰
- [`src/app/api/location/route.ts`](../src/app/api/location/route.ts) · ۲
- [`src/app/api/mixin/[...path]/route.ts`](../src/app/api/mixin/%5B...path%5D/route.ts) · ۰
- [`src/app/api/reservations/route.ts`](../src/app/api/reservations/route.ts) · ۲
- [`src/app/api/service/[...path]/route.ts`](../src/app/api/service/%5B...path%5D/route.ts) · ۰
- [`src/app/api/slots/route.ts`](../src/app/api/slots/route.ts) · ۱
- [`src/app/api/source-click/route.ts`](../src/app/api/source-click/route.ts) · ۰
- [`src/app/api/visitor/route.ts`](../src/app/api/visitor/route.ts) · ۰
- [`src/app/error.tsx`](../src/app/error.tsx) · ۰
- [`src/app/global-error.tsx`](../src/app/global-error.tsx) · ۰
- [`src/app/lab/connection/page.tsx`](../src/app/lab/connection/page.tsx) · ۱
- [`src/app/lab/crawler/page.tsx`](../src/app/lab/crawler/page.tsx) · ۰
- [`src/app/lab/crawler/viewer.tsx`](../src/app/lab/crawler/viewer.tsx) · ۱
- [`src/app/lab/loading/page.tsx`](../src/app/lab/loading/page.tsx) · ۲
- [`src/app/lab/mixin-loading/page.tsx`](../src/app/lab/mixin-loading/page.tsx) · ۱
- [`src/app/lab/mixin/page.tsx`](../src/app/lab/mixin/page.tsx) · ۰
- [`src/app/lab/offers/page.tsx`](../src/app/lab/offers/page.tsx) · ۱۴
- [`src/app/lab/states/page.tsx`](../src/app/lab/states/page.tsx) · ۰
- [`src/app/layout.tsx`](../src/app/layout.tsx) · ۰
- [`src/app/mixin.css`](../src/app/mixin.css) · ۱۸۸
- [`src/app/mixin/admin/page.tsx`](../src/app/mixin/admin/page.tsx) · ۰
- [`src/app/mixin/error.tsx`](../src/app/mixin/error.tsx) · ۰
- [`src/app/mixin/layout.tsx`](../src/app/mixin/layout.tsx) · ۰
- [`src/app/mixin/login/page.tsx`](../src/app/mixin/login/page.tsx) · ۰
- [`src/app/mixin/onboarding/page.tsx`](../src/app/mixin/onboarding/page.tsx) · ۰
- [`src/app/mixin/page.tsx`](../src/app/mixin/page.tsx) · ۰
- [`src/app/mixin/signup/page.tsx`](../src/app/mixin/signup/page.tsx) · ۰
- [`src/app/mixin/sites/[slug]/page.tsx`](../src/app/mixin/sites/%5Bslug%5D/page.tsx) · ۰
- [`src/app/not-found.tsx`](../src/app/not-found.tsx) · ۰
- [`src/app/page.tsx`](../src/app/page.tsx) · ۰
- [`src/app/payment/demo/page.tsx`](../src/app/payment/demo/page.tsx) · ۰
- [`src/app/probe.tsx`](../src/app/probe.tsx) · ۳
- [`src/app/search/page.tsx`](../src/app/search/page.tsx) · ۰
- [`src/app/sites/beauty/[slug]/page.tsx`](../src/app/sites/beauty/%5Bslug%5D/page.tsx) · ۰
- [`src/app/sites/beauty/error.tsx`](../src/app/sites/beauty/error.tsx) · ۰
- [`src/app/sites/beauty/layout.tsx`](../src/app/sites/beauty/layout.tsx) · ۰
- [`src/app/sites/beauty/not-found.tsx`](../src/app/sites/beauty/not-found.tsx) · ۰
- [`src/app/style.css`](../src/app/style.css) · ۳۸۳

</details>

<details>
<summary>src/assets <bdi>(6)</bdi></summary>

- [`src/assets/Vazirmatn-LICENSE.txt`](../src/assets/Vazirmatn-LICENSE.txt) · ۰
- [`src/assets/Vazirmatn.woff2`](../src/assets/Vazirmatn.woff2) · باینری
- [`src/assets/brand/torob-beauty-mono.svg`](../src/assets/brand/torob-beauty-mono.svg) · ۰
- [`src/assets/brand/torob-beauty.svg`](../src/assets/brand/torob-beauty.svg) · ۰
- [`src/assets/sport/phosphor-LICENSE.txt`](../src/assets/sport/phosphor-LICENSE.txt) · ۱
- [`src/assets/sport/phosphor-racquet.svg`](../src/assets/sport/phosphor-racquet.svg) · ۱

</details>

<details>
<summary>src/components <bdi>(66)</bdi></summary>

- [`src/components/beauty/booking-options.tsx`](../src/components/beauty/booking-options.tsx) · ۴
- [`src/components/beauty/category-glyphs.json`](../src/components/beauty/category-glyphs.json) · ۰
- [`src/components/beauty/category-icon.tsx`](../src/components/beauty/category-icon.tsx) · ۰
- [`src/components/beauty/discovery.tsx`](../src/components/beauty/discovery.tsx) · ۲۱
- [`src/components/beauty/results.tsx`](../src/components/beauty/results.tsx) · ۹۳
- [`src/components/beauty/use-beauty-inventory.ts`](../src/components/beauty/use-beauty-inventory.ts) · ۹
- [`src/components/mixin/admin.tsx`](../src/components/mixin/admin.tsx) · ۱۳۱
- [`src/components/mixin/beauty-calendar.tsx`](../src/components/mixin/beauty-calendar.tsx) · ۱۵
- [`src/components/mixin/beauty-services.tsx`](../src/components/mixin/beauty-services.tsx) · ۲۰
- [`src/components/mixin/booking-extras.tsx`](../src/components/mixin/booking-extras.tsx) · ۱۰
- [`src/components/mixin/booking-order-details.tsx`](../src/components/mixin/booking-order-details.tsx) · ۲۶
- [`src/components/mixin/booking-selection.tsx`](../src/components/mixin/booking-selection.tsx) · ۳
- [`src/components/mixin/club-reviews.tsx`](../src/components/mixin/club-reviews.tsx) · ۱۷
- [`src/components/mixin/club-site.tsx`](../src/components/mixin/club-site.tsx) · ۱۸۴
- [`src/components/mixin/commerce-setup.tsx`](../src/components/mixin/commerce-setup.tsx) · ۱۶
- [`src/components/mixin/controls.tsx`](../src/components/mixin/controls.tsx) · ۱
- [`src/components/mixin/court-photos.tsx`](../src/components/mixin/court-photos.tsx) · ۵
- [`src/components/mixin/courts.tsx`](../src/components/mixin/courts.tsx) · ۷۲
- [`src/components/mixin/demo-gateway.tsx`](../src/components/mixin/demo-gateway.tsx) · ۲
- [`src/components/mixin/discounts.tsx`](../src/components/mixin/discounts.tsx) · ۴۱
- [`src/components/mixin/entry.tsx`](../src/components/mixin/entry.tsx) · ۴
- [`src/components/mixin/error-boundary.tsx`](../src/components/mixin/error-boundary.tsx) · ۰
- [`src/components/mixin/loading.tsx`](../src/components/mixin/loading.tsx) · ۶
- [`src/components/mixin/location-map.tsx`](../src/components/mixin/location-map.tsx) · ۲
- [`src/components/mixin/location-picker.tsx`](../src/components/mixin/location-picker.tsx) · ۲
- [`src/components/mixin/modal.tsx`](../src/components/mixin/modal.tsx) · ۲
- [`src/components/mixin/order-appointments.tsx`](../src/components/mixin/order-appointments.tsx) · ۱۱
- [`src/components/mixin/order-details.tsx`](../src/components/mixin/order-details.tsx) · ۳۶
- [`src/components/mixin/order-menu.tsx`](../src/components/mixin/order-menu.tsx) · ۱
- [`src/components/mixin/orders.tsx`](../src/components/mixin/orders.tsx) · ۴۹
- [`src/components/mixin/pricing.tsx`](../src/components/mixin/pricing.tsx) · ۴
- [`src/components/mixin/profile.tsx`](../src/components/mixin/profile.tsx) · ۲
- [`src/components/mixin/reservation-editor.tsx`](../src/components/mixin/reservation-editor.tsx) · ۶۵
- [`src/components/mixin/review-feed.tsx`](../src/components/mixin/review-feed.tsx) · ۳
- [`src/components/mixin/salon-page.tsx`](../src/components/mixin/salon-page.tsx) · ۳
- [`src/components/mixin/service-add-ons.tsx`](../src/components/mixin/service-add-ons.tsx) · ۲
- [`src/components/mixin/services.tsx`](../src/components/mixin/services.tsx) · ۴۵
- [`src/components/mixin/session-list.tsx`](../src/components/mixin/session-list.tsx) · ۵۲
- [`src/components/mixin/settings.tsx`](../src/components/mixin/settings.tsx) · ۴۷
- [`src/components/mixin/shopper-account.tsx`](../src/components/mixin/shopper-account.tsx) · ۱۷
- [`src/components/mixin/shopper-receipt.tsx`](../src/components/mixin/shopper-receipt.tsx) · ۱۵
- [`src/components/mixin/staff.tsx`](../src/components/mixin/staff.tsx) · ۱۶
- [`src/components/mixin/toasts.tsx`](../src/components/mixin/toasts.tsx) · ۱
- [`src/components/mixin/use-tenant-inventory.ts`](../src/components/mixin/use-tenant-inventory.ts) · ۴
- [`src/components/mixin/visitor-login.tsx`](../src/components/mixin/visitor-login.tsx) · ۱
- [`src/components/mixin/weekly-calendar.tsx`](../src/components/mixin/weekly-calendar.tsx) · ۲۷
- [`src/components/mixin/workspace.tsx`](../src/components/mixin/workspace.tsx) · ۱۰۷
- [`src/components/shared/error-screen.tsx`](../src/components/shared/error-screen.tsx) · ۳
- [`src/components/sport/court-preview.tsx`](../src/components/sport/court-preview.tsx) · ۱۷
- [`src/components/sport/date-navigation.tsx`](../src/components/sport/date-navigation.tsx) · ۲
- [`src/components/sport/date-picker.tsx`](../src/components/sport/date-picker.tsx) · ۵
- [`src/components/sport/discovery.tsx`](../src/components/sport/discovery.tsx) · ۳۳۵
- [`src/components/sport/equipment-carousel.tsx`](../src/components/sport/equipment-carousel.tsx) · ۱۹
- [`src/components/sport/external-offers.tsx`](../src/components/sport/external-offers.tsx) · ۱۷
- [`src/components/sport/external-preview.tsx`](../src/components/sport/external-preview.tsx) · ۴۶
- [`src/components/sport/filter-choices.tsx`](../src/components/sport/filter-choices.tsx) · ۱
- [`src/components/sport/fit-items.tsx`](../src/components/sport/fit-items.tsx) · ۱
- [`src/components/sport/footer.tsx`](../src/components/sport/footer.tsx) · ۲۱
- [`src/components/sport/icon.tsx`](../src/components/sport/icon.tsx) · ۵
- [`src/components/sport/loading.tsx`](../src/components/sport/loading.tsx) · ۳
- [`src/components/sport/price-range.tsx`](../src/components/sport/price-range.tsx) · ۲
- [`src/components/sport/promotions.tsx`](../src/components/sport/promotions.tsx) · ۶
- [`src/components/sport/time-slot-grid.tsx`](../src/components/sport/time-slot-grid.tsx) · ۳
- [`src/components/sport/use-demo-inventory.ts`](../src/components/sport/use-demo-inventory.ts) · ۳
- [`src/components/sport/use-responsive-ribbon.ts`](../src/components/sport/use-responsive-ribbon.ts) · ۲
- [`src/components/sport/venue-map.tsx`](../src/components/sport/venue-map.tsx) · ۲۴

</details>

<details>
<summary>src/lib <bdi>(59)</bdi></summary>

- [`src/lib/beauty-crawler/catalog.ts`](../src/lib/beauty-crawler/catalog.ts) · ۴
- [`src/lib/beauty-crawler/model.ts`](../src/lib/beauty-crawler/model.ts) · ۰
- [`src/lib/beauty-crawler/normalize.ts`](../src/lib/beauty-crawler/normalize.ts) · ۰
- [`src/lib/beauty-crawler/parse.ts`](../src/lib/beauty-crawler/parse.ts) · ۰
- [`src/lib/beauty-crawler/runner.ts`](../src/lib/beauty-crawler/runner.ts) · ۰
- [`src/lib/beauty-crawler/seed.json`](../src/lib/beauty-crawler/seed.json) · ۰
- [`src/lib/beauty-crawler/shortlist.json`](../src/lib/beauty-crawler/shortlist.json) · ۰
- [`src/lib/beauty-crawler/shortlist.ts`](../src/lib/beauty-crawler/shortlist.ts) · ۵
- [`src/lib/beauty/appointments.ts`](../src/lib/beauty/appointments.ts) · ۵۰
- [`src/lib/beauty/booking-orders.ts`](../src/lib/beauty/booking-orders.ts) · ۱۵
- [`src/lib/beauty/catalog.ts`](../src/lib/beauty/catalog.ts) · ۰
- [`src/lib/beauty/demo.ts`](../src/lib/beauty/demo.ts) · ۹۲
- [`src/lib/beauty/live.ts`](../src/lib/beauty/live.ts) · ۲۳
- [`src/lib/beauty/mixin.ts`](../src/lib/beauty/mixin.ts) · ۲
- [`src/lib/beauty/nail-extras.ts`](../src/lib/beauty/nail-extras.ts) · ۰
- [`src/lib/beauty/products.ts`](../src/lib/beauty/products.ts) · ۰
- [`src/lib/beauty/site.ts`](../src/lib/beauty/site.ts) · ۸
- [`src/lib/beauty/slot-display.ts`](../src/lib/beauty/slot-display.ts) · ۰
- [`src/lib/crawler/alo-reader.ts`](../src/lib/crawler/alo-reader.ts) · ۱۴
- [`src/lib/crawler/catalog.ts`](../src/lib/crawler/catalog.ts) · ۷۱
- [`src/lib/crawler/normalize.ts`](../src/lib/crawler/normalize.ts) · ۴
- [`src/lib/crawler/parse.ts`](../src/lib/crawler/parse.ts) · ۴۴
- [`src/lib/crawler/runner.ts`](../src/lib/crawler/runner.ts) · ۳
- [`src/lib/crawler/sources.ts`](../src/lib/crawler/sources.ts) · ۵۰
- [`src/lib/crawler/types.ts`](../src/lib/crawler/types.ts) · ۱۷
- [`src/lib/integration.ts`](../src/lib/integration.ts) · ۲
- [`src/lib/mixin-path.ts`](../src/lib/mixin-path.ts) · ۰
- [`src/lib/mobile-viewport.ts`](../src/lib/mobile-viewport.ts) · ۰
- [`src/lib/server/beauty-catalog.ts`](../src/lib/server/beauty-catalog.ts) · ۳
- [`src/lib/server/club-handoff.ts`](../src/lib/server/club-handoff.ts) · ۲۵
- [`src/lib/server/club-reviews.ts`](../src/lib/server/club-reviews.ts) · ۴۶
- [`src/lib/server/court-images.ts`](../src/lib/server/court-images.ts) · ۲۶
- [`src/lib/server/database.ts`](../src/lib/server/database.ts) · ۰
- [`src/lib/server/demo-payment.ts`](../src/lib/server/demo-payment.ts) · ۲
- [`src/lib/server/external-catalog.ts`](../src/lib/server/external-catalog.ts) · ۲۲
- [`src/lib/server/inventory-service.ts`](../src/lib/server/inventory-service.ts) · ۶۸
- [`src/lib/server/inventory-store.ts`](../src/lib/server/inventory-store.ts) · ۵۸
- [`src/lib/server/mixin-accounts.ts`](../src/lib/server/mixin-accounts.ts) · ۲۸
- [`src/lib/server/shopper-account.ts`](../src/lib/server/shopper-account.ts) · ۱۷
- [`src/lib/server/visitor-session.ts`](../src/lib/server/visitor-session.ts) · ۱
- [`src/lib/service-url.ts`](../src/lib/service-url.ts) · ۰
- [`src/lib/shared/numbers.ts`](../src/lib/shared/numbers.ts) · ۰
- [`src/lib/shared/request-id.ts`](../src/lib/shared/request-id.ts) · ۰
- [`src/lib/sport/catalog.ts`](../src/lib/sport/catalog.ts) · ۸۲
- [`src/lib/sport/club-calendar.ts`](../src/lib/sport/club-calendar.ts) · ۲۰
- [`src/lib/sport/club-presentation.ts`](../src/lib/sport/club-presentation.ts) · ۱۲
- [`src/lib/sport/data/README.md`](../src/lib/sport/data/README.md) · ۱
- [`src/lib/sport/data/tehran-neighborhoods.json`](../src/lib/sport/data/tehran-neighborhoods.json) · ۱
- [`src/lib/sport/demo-inventory.ts`](../src/lib/sport/demo-inventory.ts) · ۶۰
- [`src/lib/sport/discounts.ts`](../src/lib/sport/discounts.ts) · ۲۶
- [`src/lib/sport/equipment.ts`](../src/lib/sport/equipment.ts) · ۱
- [`src/lib/sport/filters.ts`](../src/lib/sport/filters.ts) · ۳۰
- [`src/lib/sport/inventory-actions.ts`](../src/lib/sport/inventory-actions.ts) · ۴۵۱
- [`src/lib/sport/location.ts`](../src/lib/sport/location.ts) · ۱
- [`src/lib/sport/mixin-model.ts`](../src/lib/sport/mixin-model.ts) · ۲۹
- [`src/lib/sport/neighborhoods.ts`](../src/lib/sport/neighborhoods.ts) · ۱
- [`src/lib/sport/orders.ts`](../src/lib/sport/orders.ts) · ۱۵
- [`src/lib/sport/payment-gateways.ts`](../src/lib/sport/payment-gateways.ts) · ۵
- [`src/lib/sport/session-view.ts`](../src/lib/sport/session-view.ts) · ۱

</details>

<details>
<summary>tests <bdi>(30)</bdi></summary>

- [`tests/beauty-booking.test.mjs`](../tests/beauty-booking.test.mjs) · ۱۱۳
- [`tests/beauty-crawler.test.mjs`](../tests/beauty-crawler.test.mjs) · ۲۴
- [`tests/beauty-demo.test.mjs`](../tests/beauty-demo.test.mjs) · ۶
- [`tests/beauty-live.test.mjs`](../tests/beauty-live.test.mjs) · ۴۲
- [`tests/beauty-mixin.test.mjs`](../tests/beauty-mixin.test.mjs) · ۴۵
- [`tests/beauty-products.test.mjs`](../tests/beauty-products.test.mjs) · ۰
- [`tests/beauty-site.test.mjs`](../tests/beauty-site.test.mjs) · ۴۳
- [`tests/beauty-working-hours.test.mjs`](../tests/beauty-working-hours.test.mjs) · ۱۵۷
- [`tests/booking-calendar.test.mjs`](../tests/booking-calendar.test.mjs) · ۲۸۲
- [`tests/booking-handoff.test.mjs`](../tests/booking-handoff.test.mjs) · ۱۵
- [`tests/booking-order-contract.test.mjs`](../tests/booking-order-contract.test.mjs) · ۱۱
- [`tests/booking-presentation.test.mjs`](../tests/booking-presentation.test.mjs) · ۳۲
- [`tests/booking-reviews.test.mjs`](../tests/booking-reviews.test.mjs) · ۴۱
- [`tests/booking-time.test.mjs`](../tests/booking-time.test.mjs) · ۳۸
- [`tests/capacity.test.mjs`](../tests/capacity.test.mjs) · ۰
- [`tests/crawler.test.mjs`](../tests/crawler.test.mjs) · ۶۸
- [`tests/demo-checkout.test.mjs`](../tests/demo-checkout.test.mjs) · ۳۸
- [`tests/demo-inventory.test.mjs`](../tests/demo-inventory.test.mjs) · ۲۴
- [`tests/discounts.test.mjs`](../tests/discounts.test.mjs) · ۴۶
- [`tests/inventory-service.test.mjs`](../tests/inventory-service.test.mjs) · ۳۴
- [`tests/location.test.mjs`](../tests/location.test.mjs) · ۱۵
- [`tests/mixin-accounts.test.mjs`](../tests/mixin-accounts.test.mjs) · ۳۹
- [`tests/mobile-viewport.test.mjs`](../tests/mobile-viewport.test.mjs) · ۰
- [`tests/orders.test.mjs`](../tests/orders.test.mjs) · ۵۷
- [`tests/persian-calendar.test.mjs`](../tests/persian-calendar.test.mjs) · ۷
- [`tests/session-view.test.mjs`](../tests/session-view.test.mjs) · ۱
- [`tests/shared-inventory.test.mjs`](../tests/shared-inventory.test.mjs) · ۳۰
- [`tests/shopper-account.test.mjs`](../tests/shopper-account.test.mjs) · ۱۳
- [`tests/sport-discovery.test.mjs`](../tests/sport-discovery.test.mjs) · ۳۵
- [`tests/torob-offer.test.mjs`](../tests/torob-offer.test.mjs) · ۱۰۱

</details>

<details>
<summary>ریشه <bdi>(11)</bdi></summary>

- [`.env.example`](../.env.example) · ۳
- [`.gitignore`](../.gitignore) · ۰
- [`.vercelignore`](../.vercelignore) · ۰
- [`AGENTS.md`](../AGENTS.md) · ۰
- [`README.md`](../README.md) · ۰
- [`next-env.d.ts`](../next-env.d.ts) · ۰
- [`next.config.ts`](../next.config.ts) · ۱
- [`package-lock.json`](../package-lock.json) · ۰
- [`package.json`](../package.json) · ۰
- [`tsconfig.json`](../tsconfig.json) · ۰
- [`vercel.json`](../vercel.json) · ۰

</details>

