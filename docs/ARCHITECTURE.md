# معماری و مدل داده

[اجرای سیستم](#runtime) · [ERD و مدل داده](#data-model) · [دیاگرام‌های ماژول‌ها](#modules) · [راهنمای تصویری](#illustrations)

<a name="runtime"></a>

## اجرای سیستم

```mermaid
flowchart LR
  USER["کاربر به دنبال خدمت و وقت"] --> TOROB["ترب بیوتی"]
  TOROB -->|رزرو سریع| SALONSITE["سایت اختصاصی سالن"]
  TOROB -->|ارجاع| EXTERNAL["سامانه رزرو بیرونی"]
  TOROB -->|تماس| PHONE["سالن"]
  OWNER["مدیر سالن"] --> PANEL["پنل میکسین"]
  PANEL --> MIXIN["سرویس رزرو میکسین"]
  SALONSITE --> MIXIN
  MIXIN --> DB[("PostgreSQL میکسین")]
  WORKER["ورکر ارجاعی"] --> SOURCES["صفحات عمومی منابع منتخب"]
  WORKER --> DB
  TOROB -->|خواندن مشاهده ارجاعی| MIXIN
  DB -.->|وب‌هوک امضاشده| READ[("تصویر عمومی در ترب")]
  READ -.-> TOROB
  TOROB -->|گروه محصول مرتبط| PRODUCTS["جست‌وجوی کالای ترب"]
```

**یک مسیر رزرو و دو مسیر جایگزین.** سریع از ظرفیت قابل‌محاسبهٔ میکسین استفاده می‌کند. ارجاع کاربر را برای انتخاب و ثبت نهایی به سامانهٔ سالن می‌برد. کارت تماس وقتی کاربرد دارد که مسیر رزرو آنلاین در عرضهٔ منتخب تعریف نشده باشد.

**مرجع ظرفیت.** سایت سالن و پنل به یک سرویس رزرو وصل‌اند. بلیت یک‌بارمصرف برای انتقال انتخاب‌هاست. موقع ثبت نهایی، تراکنش میکسین زمان، مدت، قیمت و تداخل را دوباره بررسی می‌کند.

**خواندن داده.** ترب در محیط آنلاین نسخهٔ عمومی ظرفیت را از پایگاه مستقل خود می‌خواند. میکسین تغییرات را با وب‌هوک امضاشده می‌فرستد و مرجع نهایی ثبت رزرو است. ورکر ارجاعی جدا از تعامل کاربر اجرا می‌شود. کاروسل محصولات در هنگام درخواست گروه کالا از نتایج ترب داده می‌گیرد و کش کوتاه دارد.

<a name="data-model"></a>

## ERD و مدل داده

مدل منطقی، واحدهای محصول و رابطه‌هایشان را نشان می‌دهد. در نسخهٔ فعلی، بخش زیادی از این واحدها داخل یک snapshot از نوع JSONB ذخیره یا هنگام خواندن محاسبه می‌شوند. در دیاگرام فیزیکی، تنها کلیدهای خارجی موجود در DDL مشخص شده‌اند.

### مدل کلی

```mermaid
erDiagram
  OWNER_ACCOUNT o|..o| SALON : manages
  SALON ||..o{ SPECIALIST : defines
  SALON ||..o{ OFFERING : publishes
  STANDARD_SERVICE ||..o{ OFFERING : classifies
  SPECIALIST ||..o{ OFFERING : provides
  SPECIALIST ||..o{ WORKING_PERIOD : works
  OFFERING ||..o{ AVAILABLE_START : yields
  SALON ||..o{ BOOKING_ORDER : receives
  BOOKING_ORDER ||..|{ APPOINTMENT : groups
  OFFERING ||..o{ APPOINTMENT : priced_as
  APPOINTMENT ||..o{ ADDON_LINE : includes
  BOOKING_ORDER ||..o| REVIEW : can_receive
  SALON ||..o{ REFERRAL_OBSERVATION : may_have
```

| موجودیت محوری | کلید یا مرجع | محل واقعی |
| --- | --- | --- |
| سالن و سایت | شناسهٔ سالن و `siteSlug` | `data.venues[]` و ارجاع حساب به سالن. انتشار سایت و اتصال به ترب دو وضعیت جدا هستند |
| خدمت استاندارد | `serviceId`، دسته و پذیرش | کاتالوگ ثابت کد. سالن زیرمجموعهٔ خدمات فعال را انتخاب می‌کند |
| متخصص و ارائهٔ خدمت | شناسهٔ متخصص و زوج متخصص–خدمت | `venue.beauty.staff[]` و `offerings[]`. قیمت و مدت پایه روی ارائه است |
| برنامه و ظرفیت | شناسهٔ تقویم، روز و زمان؛ منبع رزرو `beauty~staffId~serviceId` | `venue.beauty.calendars[]` و کلید `venueId/date/resourceId` در `data.schedules` |
| سفارش و نوبت ثبت‌شده | `bookingGroup`، شمارهٔ عمومی و شناسهٔ هر نوبت | نوبت‌های ثبت‌شده و آرشیوشده در snapshot. ترتیب و مبلغ گروه در هنگام خواندن به دست می‌آید |
| ارجاع و تماس | شناسهٔ فهرست منتخب، URL منبع و نوع کارت | فهرست نسخه‌شده و آخرین مشاهدهٔ معتبر. نمایش کارت تماسی موجودی تولید نمی‌کند |

### مدل فیزیکی

```mermaid
erDiagram
  MIXIN_ACCOUNTS ||--o{ MIXIN_SESSIONS : "account_id FK"
  MIXIN_ACCOUNTS {
    uuid id PK
    text email UK
    text password_hash
    text venue_id UK
    text site_slug UK
    timestamptz trial_ends_at
  }
  MIXIN_SESSIONS {
    text token_hash PK
    uuid account_id FK
    timestamptz expires_at
  }
  SPORT_DEMO_INVENTORY {
    integer id PK
    integer revision
    jsonb data
  }
  SPORT_DEMO_INVENTORY_REQUESTS {
    uuid id PK
    text fingerprint
    integer revision
  }
  BEAUTY_PAYMENT_INTENTS {
    text id PK
    text visitor_id
    jsonb payload
    text status
    jsonb result
    timestamptz expires_at
  }
  MIXIN_BOOKING_HANDOFFS {
    text id PK
    jsonb payload
    timestamptz expires_at
  }
  SPORT_CLUB_REVIEWS {
    text id PK
    text venue_id
    text order_number
    text visitor_id
    jsonb data
  }
  BEAUTY_REFERRAL_PILOT {
    text id PK
    jsonb venue
    jsonb report
    text lease_token
    timestamptz next_run
  }
  BEAUTY_INVENTORY_OUTBOX {
    integer id PK
    integer sequence
    jsonb snapshot
    bool delivered
    timestamptz next_attempt
  }
  BEAUTY_INVENTORY_PROJECTION {
    integer id PK
    integer sequence
    jsonb snapshot
  }
```

جدول‌های `mixin_shopper_profiles` برای پروفایل دمو، `mixin_court_images` برای تصاویر مدل سازگار با دادهٔ قدیمی، `sport_service_attempts` برای محدودسازی تلاش و `beauty_source_catalog` برای گزارش پژوهش حضور دارند. جدول‌های `probe_slots` و `probe_reservations` متعلق به تست اتصال دو استقرارند. رابطهٔ FK و یکتایی `probe_reservations.slot_id` به جدول ظرفیت مصنوعی محدود است. قاعدهٔ تداخل رزرو واقعی دمو در منطق تراکنش موجودی پیاده شده است. [ذخیرهٔ موجودی](../src/lib/server/inventory-store.ts) · [DDL آزمون اتصال](../database/migrations/202611240001_deployment_probe.sql)

جداول اصلی در پایگاه میکسین هستند. `beauty_inventory_projection` در پیکربندی وب‌هوک، پایگاه جداگانهٔ ترب را می‌خواهد. کلیدهای قدیمی در DDL بخشی از قرارداد سازگاری داده‌اند.

<a name="modules"></a>

## ماژول‌ها

### ۱. هویت، سالن و انتشار

```mermaid
erDiagram
  OWNER_ACCOUNT ||--o{ OWNER_SESSION : opens
  OWNER_ACCOUNT o|..o| SALON : owns
  SALON ||..o| PUBLISHED_SITE : exposes
  SALON ||..o| TOROB_CONNECTION : configures
```

- حساب مدیر با ایمیل یکتا و هش رمز ذخیره می‌شود. `venue_id` یکتا و پیش از تکمیل آنبوردینگ تهی است. در این پیاده‌سازی، هر حساب حداکثر یک سالن متصل دارد.
- سایت از همان شناسه و نامک سالن ساخته می‌شود. `published` و `torobStatus` می‌توانند مستقل تغییر کنند. تنظیمات محل، اطلاعات تماس، پذیرش و ظاهر جزو دادهٔ سالن‌اند.
- کاربر رزرو و مدیر سالن دو مسیر هویت جدا دارند. ورود بازدیدکننده در دمو یک هویت ثابت با کوکی امضاشده است. پروفایل این بازدیدکننده جدا ذخیره می‌شود. [حساب مدیر](../src/lib/server/mixin-accounts.ts) · [هویت دمو](../src/lib/server/visitor-session.ts)

### ۲. خدمات، متخصص و افزودنی

```mermaid
erDiagram
  SERVICE_CATEGORY ||..|{ STANDARD_SERVICE : groups
  STANDARD_SERVICE ||..o{ OFFERING : identifies
  SPECIALIST ||..o{ OFFERING : delivers
  SALON ||..o{ OFFERING : configures
  STANDARD_SERVICE ||..o{ ADDON_CONFIG : accepts
  SALON ||..o{ ADDON_CONFIG : prices
```

- `BeautyOffering` با `staffId`، `serviceId`، `price` و `duration` تعریف می‌شود. `priceRules` می‌تواند برای روز هفته و بازهٔ ساعت مبلغ دیگری بدهد.
- افزودنی از خدمت اصلی جداست. `NailExtraConfig` شناسه، خدمت، قیمت و واحد عددی یا نوبتی دارد. افزودنی قیمت نهایی را تغییر می‌دهد و مدت یا ظرفیت جدید ایجاد نمی‌کند. قیمت قلم انتخاب‌شده در نوبت ثبت می‌شود. [مدل خدمت](../src/lib/beauty/mixin.ts) · [افزودنی‌ها](../src/lib/beauty/nail-extras.ts)

### ۳. تقویم، ظرفیت و نوبت

```mermaid
erDiagram
  SPECIALIST }o..o{ BEAUTY_CALENDAR : assigned
  STANDARD_SERVICE }o..o{ BEAUTY_CALENDAR : eligible
  BEAUTY_CALENDAR ||..|{ WEEKLY_WINDOW : repeats
  OFFERING ||..o{ AVAILABLE_START : generates
  SPECIALIST ||..o{ OCCUPIED_INTERVAL : blocks
  APPOINTMENT ||..o| OCCUPIED_INTERVAL : consumes
```

- تقویم شناسهٔ متخصصان و خدمات، بازه یا حالت تکرارشونده و ردیف‌های روز و ساعت را نگه می‌دارد. پنجرهٔ رزرو با گذشت روزها حرکت می‌کند.
- زمان شروع از ساعت کاری، مدت خدمت و گام کوتاه‌ترین خدمت فعال متخصص محاسبه می‌شود. کل بازهٔ خدمت باید جا شود. یک نوبت رزروشده می‌تواند شروع‌های خدمات دیگر همان متخصص را هم مسدود کند.
- شروع‌های آزاد عمدتاً محاسبه می‌شوند. رزرو، بستن و استثناها در `schedules` می‌آیند. بررسی گذشته بودن با زمان تهران و ساعت سرور انجام می‌شود. [محاسبهٔ وقت](../src/lib/beauty/appointments.ts) · [تست تداخل](../tests/beauty-working-hours.test.mjs)

### ۴. انتقال، پرداخت و سفارش

```mermaid
erDiagram
  VISITOR ||..o{ BOOKING_HANDOFF : receives
  VISITOR ||..o{ PAYMENT_INTENT : attempts
  SALON ||..o{ BOOKING_ORDER : receives
  PAYMENT_INTENT o|..o| BOOKING_ORDER : confirms
  BOOKING_ORDER ||..|{ APPOINTMENT : contains
  APPOINTMENT ||..o{ ADDON_LINE : snapshots
  REQUEST_ID o|..o| PAYMENT_INTENT : identifies_checkout
```

- بلیت انتقال، انتخاب‌ها و مسیر مقصد را با توکن یک‌بارمصرف و مهلت ۶۰ ثانیه نگه می‌دارد. پرداخت آزمایشی یک intent جدا و مهلت ۱۰ دقیقه برای حالت pending دارد. تلاش‌های تازه برای یک سبد می‌توانند intent جدا بسازند.
- در موفقیت، قیمت و ظرفیت در مرجع میکسین بررسی می‌شوند. سفارش چندخدمتی در یک تغییر اتمیک ثبت می‌شود. شناسهٔ درخواست و fingerprint از ثبت دوبارهٔ همان تغییر جلوگیری می‌کنند.
- سفارش تلفنی و حضوری می‌تواند بدون intent آنلاین ساخته شود. نوبت لغوشده می‌تواند در آرشیو سفارش بماند و ظرفیت را آزاد کند. قیمت تاریخی از قلم ثبت‌شده خوانده می‌شود. [بلیت انتقال](../src/lib/server/booking-handoff.ts) · [درگاه آزمایشی](../src/lib/server/demo-payment.ts) · [گروه سفارش](../src/lib/beauty/booking-orders.ts)

### ۵. تخفیف، اشتراک و نظر

```mermaid
erDiagram
  SALON ||..o{ DISCOUNT_CODE : defines
  SALON ||..o| TOROB_OFFER : activates
  SALON ||..o| SUBSCRIPTION : configures
  DISCOUNT_CODE o|..o{ APPOINTMENT : is_applied
  BOOKING_ORDER ||..o| REVIEW : receives
  SALON ||..o{ REVIEW : moderates
```

- نوع، مقدار، کف خرید، سقف مصرف، انقضا و تعداد مصرف کد در دادهٔ سالن هستند. مبلغ اعمال‌شده روی رزرو ذخیره می‌شود. `TOROB-BEAUTY` و پاداش تمدید به وضعیت اتصال و فعال‌سازی طرح وابسته‌اند.
- نظر میکسینی بعد از نوبت واجد شرایط قابل ثبت است. قید یکتای `venue_id, order_number` در SQL برقرار است. گزارش نظر، آن را از پاسخ عمومی و میانگین امتیاز کنار می‌گذارد و مدیر می‌تواند بازگردانی کند. [تخفیف و پاداش](../src/lib/booking/discounts.ts) · [نظرات](../src/lib/server/salon-reviews.ts)

### ۶. جستجو، منابع ارجاعی و تماس

```mermaid
erDiagram
  CURATED_LISTING ||..o{ REFERRAL_OBSERVATION : receives
  REFERRAL_OBSERVATION ||..o{ OBSERVED_SERVICE : extracts
  STANDARD_SERVICE o|..o{ OBSERVED_SERVICE : matches
  REFERRAL_OBSERVATION ||..o{ VERIFIED_DAY : covers
  VERIFIED_DAY ||..o{ EXTERNAL_APPOINTMENT : exposes
```

- کارت‌ ارجاعی از لینک، خدمات نگاشت‌شده و آخرین مشاهدهٔ معتبر ساخته می‌شود. `observedAt` نوبت و `priceObservedAt` قیمت را جدا نگه می‌دارند. روز بررسی‌شده می‌تواند صفر نوبت داشته باشد و پوشش نامعلوم نیز ممکن است.
- جستجو کارت میکسینی را با snapshot عمومی، نمایش ارجاعی را با آخرین مشاهده و کارت تماسی را با دادهٔ فهرست منتخب تغذیه می‌کند. فقط مختصات قابل‌استفاده به پین تبدیل می‌شوند. کاروسل محصولات دادهٔ مستقلی از HTML نتایج ترب می‌گیرد. [کاتالوگ منتخب](../src/lib/beauty-crawler/shortlist.json) · [قواعد استخراج و تازگی](data/#referrals)

### ۷. همگام‌سازی ترب و میکسین

```mermaid
erDiagram
  MIXIN_INVENTORY ||..o| OUTBOX : commits
  OUTBOX ||..o| TOROB_PROJECTION : replicates
  TOROB_PROJECTION ||..o{ PUBLIC_SALON : exposes
```

- outbox و تصویر خواندنی ترب هرکدام یک ردیف دارند. پیام کامل عمومی شامل شمارهٔ افزایشی و snapshot است. تلاش ناموفق برای ارسال باقی می‌ماند و گیرنده پیام تکراری یا قدیمی را دوباره اعمال نمی‌کند.
- شمارهٔ سفارش، اطلاعات مشتری و پرداخت در پیام وجود ندارند. ثبت نهایی در میکسین انجام می‌شود. این مسیر با دو پایگاه محلی آزموده شد و در محیط آنلاین دمو هم فعال است. پس از ثبت و لغو نوبت دستی، تغییر ظرفیت همان نوبت در ترب بررسی شد. [وب‌هوک](../src/lib/server/inventory-webhook.ts) · [آزمون یکپارچگی](../tests/inventory-webhook.test.mjs)

### داشبورد و گزارش‌ها

اسکورکارت‌های سالن و صف سفارش‌ها از وضعیت موجود بر اساس روز تهران محاسبه می‌شوند. برای داشبورد، فیلترهای URL و سبد موقت مرورگر جدول مستقل وجود ندارد. تاریخچهٔ سفارش‌ها از اقلام ثبت‌شده می‌آید. [داشبورد میکسین](../src/components/mixin/workspace.tsx)

<a name="illustrations"></a>

## راهنمای تصویری

### نمای کلی

![نمای کلی جست‌وجوی ترب، سایت سالن، پنل میکسین و مرجع ظرفیت](assets/architecture/00-system-overview.png)

یک مخزن، دو استقرار دارد. کاربر از جست‌وجوی ترب به سایت سالن، سایت بیرونی یا مسیر تماس می‌رسد. پنل میکسین و سایت سالن برای رزرو از یک سرویس استفاده می‌کنند. [نقطهٔ ورود](../src/app/page.tsx) · [تنظیم استقرار](../next.config.ts) · [سرویس رزرو](../src/lib/server/inventory-service.ts)

### ترب بیوتی

#### ۱. از انتخاب‌ها تا نتایج

![Xiaohei سه انتخاب جست‌وجو را روی قفل کشوی نتایج تنظیم می‌کند](assets/architecture/01-search-entry.png)

انتخاب نوع پذیرش، دستهٔ خدمت و تاریخ، صفحهٔ نتایج را می‌سازد. این سه انتخاب در نشانی صفحه می‌آیند، پس همان جست‌وجو با بازکردن لینک دوباره به دست می‌آید. [ورودی جست‌وجو](../src/app/search/page.tsx) · [انتخاب‌ها و نشانی](../src/components/beauty/discovery.tsx) · [نتایج](../src/components/beauty/results.tsx)

#### ۲. سه مسیر گرفتن وقت

![Xiaohei کارت‌های تقویم، ارجاع و تماس را می‌چیند](assets/architecture/02-booking-routes.png)

نوع کارت قدم بعدی کاربر را تعیین می‌کند. در رزرو سریع، کاربر در ترب شروع به انتخاب وقت می‌کند. در ارجاع، برای ادامه به سایت سالن می‌رود. در کارت تماسی، با سالن هماهنگ می‌کند. [رابط نتایج](../src/components/beauty/results.tsx) · [مدل سالن](../src/lib/beauty/demo.ts)

#### ۳. از سایت سالن تا دادهٔ قابل مقایسه

![Xiaohei دادهٔ ناهمگون سالن‌ها را با یک شابلون استاندارد می‌کند](assets/architecture/03-referral-crawler.png)

ورکر جدا از جست‌وجوی کاربر اجرا می‌شود. نام‌های قابل‌تطبیق به خدمات استاندارد نگاشت می‌شوند. آخرین مشاهدهٔ معتبر و نتیجهٔ آخرین تلاش جدا ذخیره می‌شوند. «روز بررسی‌شده و خالی» و «نوبت نامعلوم» دو وضعیت متفاوت‌اند. [ورکر](../scripts/crawl-worker.mjs) · [استخراج و نگاشت](../src/lib/beauty-crawler/referrals.ts) · [ذخیرهٔ مشاهده](../src/lib/server/referral-catalog.ts) · [کاتالوگ](../src/app/api/beauty-catalog/route.ts)

#### ۴. ملزومات مرتبط

![Xiaohei یک برگهٔ دسته را در دستگاه نمایش محصولات می‌گذارد](assets/architecture/04-related-products.png)

ترکیب دستهٔ خدمت و نوع پذیرش، گروه‌های ازپیش‌تعریف‌شدهٔ کالا را مشخص می‌کند. کاروسل برای هر گروه، کارت‌های محصول را از صفحهٔ عمومی نتایج ترب می‌گیرد. پاسخ کوئری ۱۵ دقیقه کش می‌شود. [کوئری‌های مرتبط](../src/lib/beauty/products.ts) · [درخواست کالا](../src/app/api/equipment/route.ts) · [خوانندهٔ HTML](../src/lib/beauty-crawler/torob-products.ts) · [کاروسل](../src/components/discovery/related-products.tsx)

### میکسین نوبت‌دهی

#### ۵. میز کار سالن

![Xiaohei میز کار تعریف متخصص، خدمت و تقویم را باز می‌کند](assets/architecture/05-mixin-workspace.png)

مدیر از ورود و راه‌اندازی وارد پنل می‌شود. متخصصان، خدمات و برنامهٔ کاری را در ماژول‌های پنل تعریف می‌کند. این سه داده تعیین می‌کنند چه خدمتی را چه کسی و در چه بازه‌ای می‌تواند ارائه دهد. [ورود و راه‌اندازی](../src/components/mixin/entry.tsx) · [پنل](../src/components/mixin/workspace.tsx) · [متخصصان](../src/components/mixin/staff.tsx) · [خدمات](../src/components/mixin/beauty-services.tsx) · [تقویم](../src/components/mixin/beauty-calendar.tsx)

#### ۶. ظرفیت مشترک متخصص

![Xiaohei بازهٔ یک نوبت را روی خط‌کش زمان قرار می‌دهد](assets/architecture/06-specialist-capacity.png)

وقت آزاد از برنامهٔ کاری و مدت خدمت محاسبه می‌شود. وقتی متخصص برای یک بازه رزرو دارد، خدمات دیگر همان متخصص در زمان هم‌پوشان هم از دسترس خارج می‌شوند. [مدل پیشنهاد خدمت](../src/lib/beauty/mixin.ts) · [محاسبهٔ وقت](../src/lib/beauty/appointments.ts) · [مدل نوبت](../src/lib/booking/demo-inventory.ts)

#### ۷. چند نوبت، یک سفارش

![Xiaohei برگه‌های نوبت را زیر یک سفارش جمع می‌کند](assets/architecture/07-payment-order.png)

بعد از نتیجهٔ موفق پرداخت آزمایشی، سرویس رزرو قیمت و ظرفیت را بازبینی می‌کند و اقلام را در یک تراکنش می‌نویسد. سبد چندنوبتی یک شمارهٔ سفارش می‌گیرد. تکرار همان درخواست، سفارش دیگری ثبت نمی‌کند. [پرداخت آزمایشی](../src/lib/server/demo-payment.ts) · [ثبت رزرو](../src/lib/booking/inventory-actions.ts) · [تراکنش](../src/lib/server/inventory-store.ts) · [گروه سفارش](../src/lib/beauty/booking-orders.ts)

### اتصال ترب و میکسین

#### ۸. انتقال انتخاب‌ها به سایت سالن

![Xiaohei بلیت یک‌بارمصرف را از گذرگاه سایت سالن عبور می‌دهد](assets/architecture/08-salon-handoff.png)

ترب یک بلیت کوتاه‌عمر برای انتخاب‌های کاربر می‌گیرد. سمت میکسین آن را یک‌بار مصرف می‌کند و کاربر با انتخاب‌هایش به صفحهٔ سالن می‌رسد. ظرفیت نهایی در سرویس رزرو میکسین بررسی می‌شود. [صدور بلیت](../src/app/api/salon-handoff/route.ts) · [اعتبار بلیت](../src/lib/server/booking-handoff.ts) · [مصرف بلیت](../src/app/api/salon-entry/route.ts) · [صفحهٔ سالن](../src/components/mixin/salon-page.tsx)

#### ۹. همگام‌سازی ظرفیت عمومی

![Xiaohei نسخهٔ تازهٔ تقویم عمومی را روی تابلو نصب می‌کند](assets/architecture/09-inventory-webhook.png)

میکسین مرجع ظرفیت است. وب‌هوک پس از تغییر، یک تصویر عمومی امضاشده را می‌فرستد و ترب فقط نسخهٔ تازه‌تر را ذخیره می‌کند. اطلاعات مشتری و پرداخت در پیام وجود ندارند. این مسیر در لوکال آزموده شده و فعال‌سازی روی دامنه‌های دمو برای انتشار بعدی است. [ثبت تغییر](../src/lib/server/inventory-store.ts) · [وب‌هوک](../src/lib/server/inventory-webhook.ts) · [گیرنده](../src/app/api/webhooks/mixin/route.ts) · [آزمون یکپارچگی](../tests/inventory-webhook.test.mjs)

### اجرای محلی

#### ۱۰. یک فرمان برای راه‌اندازی

![Xiaohei با یک دستگیره مرورگر و سرویس موجودی محلی را راه می‌اندازد](assets/architecture/10-local-runtime.png)

فرمان `npm run dev:design` سرویس موجودی محلی را در صورت نیاز بالا می‌آورد و برنامهٔ Next.js را روی پورت ۳۰۰۰ اجرا می‌کند. سرویس موجودی روی پورت ۳۱۰۱ گوش می‌دهد و دادهٔ محلی را با PGlite نگه می‌دارد. [فرمان‌ها](../package.json) · [راه‌اندازی برنامه‌ها](../scripts/dev-design.mjs) · [سرویس و ذخیرهٔ محلی](../scripts/inventory-server.mjs)
