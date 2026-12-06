import {mixinPath} from "../../lib/mixin-path";
import Link from "next/link";
import Icon from "../sport/icon";
import CategoryIcon from "../beauty/category-icon";
import { reservationPlan } from "../../lib/sport/mixin-model";
import { number } from "../../lib/sport/catalog";
const plans = [
  {
    name: "فروشگاهی سه ماهه",
    amount: 3570000,
    duration: "۳ ماه",
    features: [
      "سایت فروشگاهی اختصاصی",
      "دامنه ir و میزبانی",
      "هزینه راه اندازی در مبلغ پلن",
    ],
  },
  {
    name: "فروشگاهی شش ماهه",
    amount: 5640000,
    duration: "۶ ماه + ۱ ماه هدیه",
    features: [
      "همه امکانات فروشگاهی",
      "اتصال به ترب و درگاه پرداخت",
      "هزینه راه اندازی در مبلغ پلن",
    ],
  },
  {
    name: "فروشگاهی سالانه",
    amount: 5640000,
    duration: "۱۲ ماه",
    features: [
      "تعرفه تخفیفی مشاهده شده",
      "همه امکانات فروشگاهی",
      "هزینه راه اندازی در مبلغ پلن",
    ],
  },
];
export default function MixinPricing() {
  return (
    <div className="mx-site" dir="rtl">
      <header className="mx-marketing-header">
        <Link className="mx-wordmark" href={mixinPath('/mixin')}>
          میکسین<span>سایت ساز کسب و کار شما</span>
        </Link>
        <nav>
          <a href="#plans">تعرفه ها</a>
          <a href="#features">امکانات رزرو</a>
          <Link href={mixinPath('/mixin/login')}>
            ورود به پنل <Icon name="user" size={17} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="mx-hero">
          <div>
            <span className="mx-kicker">میکسین برای سالن های زیبایی</span>
            <h1>
              سایت سالن خودت.
              <br />
              <em>یک تقویم برای همه رزروها.</em>
            </h1>
            <p>
              خدمات، متخصصان و نوبت هایت را در سایت اختصاصی سالن ارائه کن. رزرو
              اینترنتی، تلفنی و حضوری را از یک پنل مدیریت کن.
            </p>
            <div className="mx-hero-actions">
              <Link className="mixin-primary" href={mixinPath('/mixin/signup')}>
                سایت سالن خودم را بسازم <Icon name="chevron" size={18} />
              </Link>
              <a className="mx-outline" href="#plans">
                مقایسه پلن ها
              </a>
            </div>
            <div className="mx-trust">
              <span>
                <Icon name="check" size={16} />
                ۷ روز دموی رایگان
              </span>
              <span>
                <Icon name="check" size={16} />
                بدون درصد از مبلغ رزرو
              </span>
            </div>
          </div>
          <div className="mx-preview">
            <div className="mx-preview-bar">
              <span className="mx-status-dot" />
              سایت اختصاصی سالن شما
              <Icon name="world" size={17} />
            </div>
            <div className="mx-salon-preview"><CategoryIcon category="hair" size={100}/><CategoryIcon category="nails" size={60}/></div>
            <div className="mx-preview-body">
              <span className="mx-kicker">تقویم متخصص سالن</span>
              <h3>نوبت های امروز</h3>
              <div className="mx-demo-slots">
                {["۱۶:۰۰", "۱۷:۰۰", "۱۸:۰۰"].map((t, i) => (
                  <span className={i === 1 ? "is-booked" : ""} key={t}>
                    {t}
                    <small>{i === 1 ? "رزرو شده" : "آزاد"}</small>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="mx-value-grid" id="features">
          {[
            {
              icon: "world" as const,
              title: "سایت متعلق به سالن شماست",
              body: "نام، آدرس سایت و محتوای خودت را داری؛ لینک رزرو را هر جا بخواهی به مشتری می دهی.",
            },
            {
              icon: "calendar" as const,
              title: "تقویم را یک بار مدیریت کن",
              body: "نوبت های خالی، رزروهای تلفنی و زمان های بسته را در یک جا نگه دار.",
            },
            {
              icon: "link" as const,
              title: "نمایش در ترب بیوتی، با انتخاب شما",
              body: "بعد از آماده شدن سایت، جداگانه درخواست اتصال بده؛ هزینه معرفی به اشتراک سایت ارتباطی ندارد.",
            },
          ].map((v) => (
            <article key={v.title}>
              <Icon name={v.icon} size={26} />
              <h3>{v.title}</h3>
              <p>{v.body}</p>
            </article>
          ))}
        </section>
        <section className="mx-plans-section" id="plans">
          <div className="mx-section-title">
            <span className="mx-kicker">تعرفه و امکانات</span>
            <h2>پلنی که به کار سالن شما می آید</h2>
            <p>رزرو و نوبت دهی در کنار اشتراک های فروشگاهی میکسین</p>
          </div>
          <div className="mx-plan-grid">
            <article className="mx-plan featured">
              <span className="mx-badge">پلن پیشنهادی جدید</span>
              <h3>رزرو و نوبت دهی</h3>
              <p>برای سالن های زیبایی</p>
              <div className="mx-reservation-offer">
                <h4>اشتراک سه ماهه</h4>
                <div className="mx-offer-price-row">
                  <del>{number(reservationPlan.quarterly)} تومان</del>
                  <strong>رایگان</strong>
                  <span className="mx-badge success">۷ روز دموی رایگان</span>
                </div>
                <p>بعد از دمو: {number(reservationPlan.quarterly)} تومان برای ۳ ماه</p>
              </div>
              <div className="mx-reservation-offer">
                <h4>اشتراک سالانه</h4>
                <del>{number(reservationPlan.annualBeforeDiscount)} تومان</del>
                <div className="mx-plan-price"><b>{number(reservationPlan.annual)}</b><span>تومان / سال</span></div>
              </div>
              <Link className="mixin-primary" href={mixinPath('/mixin/signup')}>
                شروع دموی رایگان
              </Link>
              <ul>
                {[
                  "سایت اختصاصی سالن",
                  "تقویم متخصصان و خدمات",
                  "قیمت گذاری و ثبت رزرو دستی",
                  "تجهیزات و خدمات جانبی",
                  "بدون هزینه راه اندازی در این پیشنهاد",
                  "بدون درصد از مبلغ رزرو",
                ].map((x) => (
                  <li key={x}>
                    <Icon name="check" size={16} />
                    {x}
                  </li>
                ))}
              </ul>
            </article>
            {plans.map((p) => (
              <article className="mx-plan" key={p.name}>
                <span className="mx-plan-type">اشتراک فروشگاهی فعلی</span>
                <h3>{p.name}</h3>
                <p>{p.duration}</p>
                <div className="mx-plan-price">
                  <b>{number(p.amount)}</b>
                  <span>تومان</span>
                </div>
                <small>شامل ۱٬۵۰۰٬۰۰۰ تومان راه اندازی اولیه</small>
                <a
                  className="mx-outline"
                  href="https://mixin.ir/pricing"
                  target="_blank"
                  rel="noreferrer"
                >
                  مشاهده در میکسین <Icon name="external" size={15} />
                </a>
                <ul>
                  {p.features.map((x) => (
                    <li key={x}>
                      <Icon name="check" size={16} />
                      {x}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
        <section className="mx-faq">
          <h2>پیش از شروع</h2>
          {[
            [
              "این پلن برای چه کسب و کاری است؟",
              "برای سالن های زیبایی بانوان و آقایان، با خدمات مو، ناخن، آرایش، مژه و ابرو و مراقبت از پوست.",
            ],
            [
              "برای هر رزرو کمیسیون می پردازم؟",
              "در پیشنهاد فعلی، هزینه میکسین اشتراک ثابت است. کارمزد احتمالی درگاه و هزینه معرفی ترب بیوتی جدا حساب می شوند.",
            ],
            [
              "بعد از ۷ روز دمو چه می شود؟",
              "برای ادامه، اشتراک سه ماهه یا سالانه را انتخاب می کنی. با تایید اولین اتصال به ترب بیوتی، ۳۰ روز رایگان هم به مهلت استفاده اضافه می شود. پرداخت اشتراک در نمونه فعلی متصل نیست.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="mx-footer">
        <span className="mx-wordmark">میکسین</span>
        <p>نمونه توسعه محصول برای رزرو و نوبت دهی</p>
        <ul>
          <li>
            <a href="https://mixin.ir/pricing" target="_blank" rel="noreferrer">
              تعرفه رسمی میکسین
            </a>
          </li>
          <li>
            <a
              href="https://sazito.com/pricing"
              target="_blank"
              rel="noreferrer"
            >
              مرجع مقایسه: تعرفه نوبت دهی سازیتو
            </a>
          </li>
        </ul>
      </footer>
    </div>
  );
}
