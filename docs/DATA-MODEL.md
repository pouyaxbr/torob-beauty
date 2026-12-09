# مدل داده و ERD ترب بیوتی و میکسین

[مدل کلی](#مدل-کلی) · [مدل فیزیکی](#مدل-فیزیکی) · [ماژول‌ها](#ماژولها) · [معماری اجرا](SYSTEM.md)

مدل منطقی، واحدهای محصول و رابطه‌هایشان را نشان می‌دهد. در نسخهٔ فعلی، بخش زیادی از این واحدها داخل یک snapshot از نوع JSONB ذخیره یا هنگام خواندن محاسبه می‌شوند. در دیاگرام فیزیکی، تنها کلیدهای خارجی موجود در DDL مشخص شده‌اند.

## مدل کلی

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

## مدل فیزیکی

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
- جستجو کارت میکسینی را با snapshot عمومی، نمایش ارجاعی را با آخرین مشاهده و کارت تماسی را با دادهٔ فهرست منتخب تغذیه می‌کند. فقط مختصات قابل‌استفاده به پین تبدیل می‌شوند. کاروسل محصولات دادهٔ مستقلی از HTML نتایج ترب می‌گیرد. [کاتالوگ منتخب](../src/lib/beauty-crawler/shortlist.json) · [قواعد استخراج و تازگی](BEAUTY-DATA.md)

### ۷. همگام‌سازی ترب و میکسین

```mermaid
erDiagram
  MIXIN_INVENTORY ||..o| OUTBOX : commits
  OUTBOX ||..o| TOROB_PROJECTION : replicates
  TOROB_PROJECTION ||..o{ PUBLIC_SALON : exposes
```

- outbox و تصویر خواندنی ترب هرکدام یک ردیف دارند. پیام کامل عمومی شامل شمارهٔ افزایشی و snapshot است. تلاش ناموفق برای ارسال باقی می‌ماند و گیرنده پیام تکراری یا قدیمی را دوباره اعمال نمی‌کند.
- شمارهٔ سفارش، اطلاعات مشتری و پرداخت در پیام وجود ندارند. ثبت نهایی در میکسین انجام می‌شود. این مسیر با دو پایگاه لوکال آزموده شده و فعال‌سازی دامنه‌های عمومی در انتشار بعدی است. [وب‌هوک](../src/lib/server/inventory-webhook.ts) · [آزمون یکپارچگی](../tests/inventory-webhook.test.mjs)

### داشبورد و گزارش‌ها

اسکورکارت‌های سالن و صف سفارش‌ها از وضعیت موجود بر اساس روز تهران محاسبه می‌شوند. برای داشبورد، فیلترهای URL و سبد موقت مرورگر جدول مستقل وجود ندارد. تاریخچهٔ سفارش‌ها از اقلام ثبت‌شده می‌آید. [داشبورد میکسین](../src/components/mixin/workspace.tsx)
