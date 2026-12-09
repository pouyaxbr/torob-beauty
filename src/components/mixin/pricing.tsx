import Link from "next/link";
import Image from "next/image";
import torobBeauty from "../../assets/brand/torob-beauty.svg";
import { mixinPath } from "../../lib/mixin-path";
import { reservationPlan } from "../../lib/booking/mixin-model";
import { torobBonusDays } from "../../lib/booking/discounts";
import { number } from "../../lib/booking/catalog";
import Icon from "../discovery/icon";
import CategoryIcon from "../beauty/category-icon";
import BookingWordmark from "./booking-wordmark";

const signup = mixinPath("/mixin/signup");
const trial = reservationPlan.trialDays;
const connection = reservationPlan.connectionBonusDays;
const offerMax = torobBonusDays(70);
const maxTrial = trial + connection + offerMax;

const benefits = [
  ["calendar", "نوبت‌های سالن را یک‌جا ببین", "رزروهای سایت، تماس تلفنی و مراجعهٔ حضوری رو توی یک تقویم ثبت کن. مشتری فقط ساعت‌های آزاد رو می‌بینه."],
  ["world", "سایت رزرو به نام سالن خودت", "لینک سایت رو توی بیوی اینستاگرام بذار یا برای مشتری بفرست تا خدمات، قیمت و ساعت‌های آزاد رو ببینه."],
  ["user", "خدمات و تیم توی یک پنل", "برای هر خدمت مدت و قیمت بذار، متخصص‌ها رو اضافه کن و ساعت کاری هر نفر رو مشخص کن."],
  ["payment", "هزینهٔ ثابت برای سایت و پنل", "سفارش‌های سالن رو از پنل دنبال کن. میکسین از مبلغ هر رزرو سهمی برنمی‌داره."],
] as const;

const setup = [
  ["سایت سالن رو بساز", "نام سالن و نشانی سایتت رو انتخاب کن."],
  ["خدمات و ساعت‌ها رو بچین", "قیمت، مدت خدمت و برنامهٔ متخصص‌ها رو مشخص کن."],
  ["لینک رزرو رو به اشتراک بذار", "لینک رو برای مشتری بفرست تا خودش نوبتش رو بگیره."],
] as const;

function LandingBrand() {
  return (
    <Link className="mx-landing-wordmark" href={mixinPath("/mixin")}>
      <BookingWordmark />
      <small aria-hidden="true">رزرو و نوبت‌دهی</small>
    </Link>
  );
}

const trialSteps = [
  { days: trial, label: "با ساخت سایت", body: "سایت و تقویم سالن را امتحان کن." },
  { days: connection, label: "با اولین اتصال تأییدشده", body: "سالن را در ترب بیوتی نمایش بده." },
  { days: offerMax, label: "با طرح تخفیف ترب بیوتی", body: "روزهای هدیه با درصد تخفیف تعیین می‌شود." },
];

function BookingPreview() {
  return (
    <div className="mx-landing-preview" aria-label="نمونهٔ سایت اختصاصی و تقویم سالن">
      <div className="mx-landing-preview-window">
        <div className="mx-landing-window-bar">
          <span><Icon name="lock" size={14}/> سایت اختصاصی سالن</span>
          <div className="mx-landing-dots" aria-hidden="true"><i/><i/><i/></div>
        </div>
        <div className="mx-landing-sample">
          <div className="mx-landing-sample-cover">
            <CategoryIcon category="hair" size={40}/>
            <div><strong>سالن زیبایی آینه</strong><small>خدمات و رزرو نوبت</small></div>
          </div>
          <div className="mx-landing-sample-service">
            <span>انتخاب خدمت</span><strong>کوتاهی و حالت‌دهی مو</strong>
          </div>
          <div className="mx-landing-sample-times">
            <span>ساعت‌های آزاد امروز</span>
            <div><b>۱۶:۰۰</b><b>۱۷:۳۰</b><b>۱۸:۴۵</b></div>
          </div>
        </div>
      </div>
      <div className="mx-landing-notice">
        <span className="mx-landing-notice-icon"><Icon name="check" size={20}/></span>
        <div><strong>نوبت ثبت شد</strong><small>تقویم سالن به‌روز شد</small></div>
      </div>
    </div>
  );
}

export default function MixinPricing() {
  return (
    <div className="mx-site mx-booking-landing" dir="rtl">
      <header className="mx-landing-header">
        <div className="mx-landing-shell mx-landing-header-inner">
          <LandingBrand />
          <nav aria-label="راهنمای صفحه">
            <a href="#features">امکانات</a>
            <a href="#example">نمونه سایت</a>
            <a href="#plans">تعرفه‌ها</a>
            <Link className="mx-outline" href={mixinPath("/mixin/login")}><Icon name="user" size={17}/>ورود به پنل</Link>
          </nav>
        </div>
      </header>

      <main className="mx-landing-shell">
        <section className="mx-landing-hero">
          <div className="mx-landing-hero-copy">
            <p className="mx-landing-kicker">سایت‌ساز نوبت‌دهی سالن‌های زیبایی</p>
            <h1>مشتری‌هات خودشون<br/><em>نوبت بگیرن</em></h1>
            <p>سایت رزرو به اسم سالن خودت رو بساز. مشتری خدمت و ساعت آزاد رو انتخاب می‌کنه و تو نوبت‌ها، سفارش‌ها و برنامهٔ تیم رو از یک پنل مدیریت می‌کنی.</p>
            <div className="mx-landing-actions">
              <Link className="mixin-primary" href={signup}>رایگان امتحان کن <Icon name="chevron" size={19}/></Link>
              <a className="mx-outline" href="#example">دیدن نمونه سایت</a>
            </div>
            <div className="mx-landing-proof">
              <span><Icon name="check" size={16}/> {number(trial)} روز رایگان از روز اول</span>
              <span><Icon name="check" size={16}/> بدون کمیسیون میکسین</span>
            </div>
          </div>
          <BookingPreview/>
        </section>

        <section id="features" className="mx-landing-section">
          <h2>از پیام‌های رزرو تا برنامهٔ تیم، همه یک‌جا</h2>
          <div className="mx-landing-benefits">
            {benefits.map(([icon,title,body])=>(
              <article key={icon}>
                <span className="mx-landing-benefit-icon"><Icon name={icon} size={24}/></span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="example" className="mx-landing-section mx-landing-example">
          <div>
            <p className="mx-landing-kicker">نمونهٔ سایت سالن</p>
            <h2>قبل از ساخت، از نگاه مشتری ببین</h2>
            <p>توی سایت نمونهٔ نسیم رویال می‌تونی خدمات رو ببینی، متخصص انتخاب کنی و ساعت‌های رزرو رو بررسی کنی.</p>
            <a className="mx-outline" href="https://mixin-booking.vercel.app/sites/beauty/demo-nasim-royal">باز کردن سایت نمونه <Icon name="external" size={16}/></a>
          </div>
          <div className="mx-landing-example-art" aria-hidden="true">
            <div className="mx-landing-example-sheet">
              <CategoryIcon category="hair" size={48}/>
              <strong>نسیم رویال</strong>
              <span>انتخاب خدمت</span><span>انتخاب متخصص</span><span>دیدن ساعت‌های آزاد</span>
            </div>
          </div>
        </section>

        <section className="mx-landing-section" id="start">
          <h2>چطور شروع کنم؟</h2>
          <ol className="mx-landing-steps">
            {setup.map(([title, body], index) => (
              <li key={title}>
                <span className="mx-landing-step-number" aria-hidden="true">{number(index + 1)}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-landing-network" aria-labelledby="landing-network-title">
          <div>
            <h2 id="landing-network-title">مشتری تازه از ترب بیوتی</h2>
            <p>وقتی سایتت آماده شد، می‌تونی درخواست اتصال به ترب بیوتی بدی. مشتری‌هایی که دنبال خدمات زیبایی هستن سالن و ساعت‌های آزادش رو می‌بینن و رزروها توی همون تقویم سالن ثبت می‌شن.</p>
          </div>
          <div className="mx-landing-network-visual" aria-hidden="true">
            <span className="mx-landing-network-node"><Icon name="world" size={28}/></span>
            <span className="mx-landing-network-line"><Icon name="link" size={21}/></span>
            <span className="mx-landing-network-node torob"><Image src={torobBeauty} alt="" width={38} height={38}/></span>
          </div>
        </section>

        <section id="plans" className="mx-landing-section mx-landing-pricing">
          <h2>رایگان شروع کن، هزینهٔ تمدید رو هم از قبل ببین</h2>
          <div className="mx-landing-pricing-grid">
            <article className="mx-landing-trial">
              <div><span className="mx-landing-trial-label">اعتبار رایگان اشتراک</span><h3>از {number(trial)} تا {number(maxTrial)} روز</h3></div>
              <ul>
                {trialSteps.map((step,index)=>(
                  <li key={step.label}>
                    <span className="mx-landing-days">{index>0 && <span>{index===2 ? "تا " : "+"}</span>}{number(step.days)} <small>روز</small></span>
                    <div><strong>{step.label}</strong><p>{step.body}</p></div>
                  </li>
                ))}
              </ul>
              <Link className="mixin-primary" href={signup}>شروع رایگان <Icon name="chevron" size={18}/></Link>
            </article>
            <div className="mx-landing-renewals">
              <article>
                <h3>سه‌ماهه</h3>
                <p>تمدید پس از پایان اعتبار رایگان</p>
                <div className="mx-landing-price"><strong>{number(reservationPlan.quarterly)}</strong><span>تومان / ۳ ماه</span></div>
              </article>
              <article>
                <h3>سالانه</h3>
                <del>{number(reservationPlan.annualBeforeDiscount)} تومان</del>
                <div className="mx-landing-price"><strong>{number(reservationPlan.annual)}</strong><span>تومان / سال</span></div>
              </article>
            </div>
          </div>
          <a className="mx-landing-store-link" href="https://mixin.ir/pricing" target="_blank" rel="noreferrer">تعرفه‌های فروشگاه‌ساز میکسین <Icon name="external" size={16}/></a>
        </section>

        <section className="mx-landing-faq" aria-labelledby="landing-faq-title">
          <h2 id="landing-faq-title">سؤال‌های قبل از شروع</h2>
          <div>
            <details>
              <summary>تا {number(maxTrial)} روز رایگان چطور حساب می‌شود؟</summary>
              <p>{number(trial)} روز با ساخت سایت، {number(connection)} روز با اولین اتصال تأییدشده و {number(torobBonusDays(10))} تا {number(offerMax)} روز با فعال‌سازی طرح تخفیف ترب بیوتی. سقف دوره با فعال ماندن اتصال و بیشترین سطح طرح به دست می‌آید.</p>
            </details>
            <details>
              <summary>برای هر سفارش هزینه‌ای می‌دم؟</summary>
              <p>میکسین از فروش سالن کمیسیون نمی‌گیرد. کارمزد احتمالی درگاه بانکی و هزینهٔ معرفی مشتری در ترب بیوتی تابع شرایط همان سرویس‌اند و جدا از اشتراک میکسین حساب می‌شوند.</p>
            </details>
            <details>
              <summary>برای استفاده از تقویم باید به ترب بیوتی وصل بشم؟</summary>
              <p>می‌توانی سایت و تقویم سالن را مستقل استفاده کنی و وقتی خواستی، از تنظیمات پنل درخواست اتصال بدهی.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="mx-landing-footer">
        <div className="mx-landing-shell"><LandingBrand /><Link href={mixinPath("/mixin/login")}>ورود به پنل</Link></div>
      </footer>
    </div>
  );
}
