"use client";
import BookingWordmark from "./booking-wordmark";
import {mixinPath} from "../../lib/mixin-path";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "../discovery/icon";
import {PanelLoading} from "./loading";
import LocationPicker, { type ClubLocation } from "./location-picker";
import {audiences, categories, type Audience} from "../../lib/beauty/catalog";
import {availableForNewSetup} from "../../lib/beauty/catalog";
import {beautyServiceOptions} from "../../lib/beauty/mixin";
import {beautyAmenities} from "../../lib/beauty/demo";
import {Choice} from "./controls";
import CategoryIcon from "../beauty/category-icon";
async function post(path: string, body: unknown) {
  const r = await fetch("/api/mixin/" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const value = await r.json();
  if (!r.ok) throw Error(value.error);
  return value;
}
function accountDestination(hasSite:boolean){const next=new URLSearchParams(window.location.search).get("next")==="connection";return mixinPath(hasSite?"/mixin/admin"+(next?"?section=connection":""):"/mixin/onboarding"+(next?"?next=connection":""));}
export default function MixinEntry({
  mode,
}: {
  mode: "signup" | "login" | "onboarding";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [step, setStep] = useState(1),
    [loaded, setLoaded] = useState(mode !== "onboarding");
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible, setVisible] = useState(false);
  const [accepted, setAccepted] = useState<Audience[]>([]),
    [serviceIds,setServiceIds]=useState<string[]>([]),
    [facilities, setFacilities] = useState<string[]>([]),
    [clubName, setClubName] = useState(""),
    [slug, setSlug] = useState(""),
    [location, setLocation] = useState<ClubLocation>({
      coordinate: null,
      district: "",
      regions: [],
    });
  useEffect(() => {
    fetch("/api/mixin/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((v) => {
        if (mode === "onboarding") {
          if (!v.account) router.replace(mixinPath("/mixin/login"));
          else if (v.account.venueId) router.replace(accountDestination(true));
          else {
            setName(v.account.name);
            setLoaded(true);
          }
        } else if (v.account)
          router.replace(
            accountDestination(!!v.account.venueId),
          );
      })
      .catch(() => {
        if (mode === "onboarding")
          setError("ارتباط با حساب برقرار نشد؛ صفحه را دوباره باز کن.");
      });
  }, [mode, router]);
  const toggle = (values: string[], value: string) =>
    values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value];
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (mode === "onboarding" && step < 3) {
      if (step === 1 && (!accepted.length || !serviceIds.length)) {
        setError("پذیرش سالن و دست کم یک خدمت را انتخاب کن.");
        return;
      }
      setStep(step + 1);
      return;
    }
    if (
      mode === "onboarding" &&
      (!location.coordinate || !location.regions.length)
    ) {
      setError("موقعیت سالن را روی نقشه مشخص کن.");
      return;
    }
    setBusy(true);
    try {
      const result = await post(
        mode === "onboarding"
          ? "onboarding"
          : mode === "signup"
            ? "register"
            : "login",
        mode === "onboarding"
          ? {
              activity:"beauty",
              audiences:accepted,
              serviceIds,
              facilities,
              clubName,
              slug: slug.trim().toLowerCase(),
              district: location.district,
              region: location.regions[0],
              regions: location.regions,
              coordinate: location.coordinate,
            }
          : { name, email, password },
      );
      router.replace(
        accountDestination(!!result.account?.venueId),
      );
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-site mx-entry" dir="rtl">
      <header className="mx-marketing-header">
        <Link className="mx-wordmark" href={mixinPath('/mixin')}>
          <BookingWordmark /><small aria-hidden="true">سایت اختصاصی سالن شما</small>
        </Link>
        <Link className="mx-pricing-link" href={mixinPath('/mixin#plans')}>
          تعرفه ها <Icon name="chevron" size={16} />
        </Link>
      </header>
      <main className="mx-entry-layout">
        <aside>
          <span className="mx-kicker">رزرو و نوبت دهی</span>
          <h1>
            {mode === "onboarding"
              ? "سایت سالنت را بساز"
              : "سالنت را آنلاین کن؛ با سایت خودت."}
          </h1>
          <p>
            یک سایت اختصاصی و یک تقویم مشترک برای رزروهای اینترنتی، تلفنی و
            حضوری.
          </p>
          <div className="mx-entry-points">
            {[
              "شروع با ۷ روز دموی رایگان",
              "بدون درصد از مبلغ رزرو",
              "اتصال اختیاری به ترب بیوتی",
            ].map((x) => (
              <span key={x}>
                <Icon name="check" size={18} />
                {x}
              </span>
            ))}
          </div>
        </aside>
        <section className="mx-entry-card">
          {!loaded ? (
            <PanelLoading shape="form" label="در حال دریافت اطلاعات حساب" error={error} onRetry={()=>window.location.reload()}/>
          ) : (
            <>
              <span className="mx-kicker">
                {mode === "onboarding"
                  ? `مرحله ${["۱", "۲", "۳"][step - 1]} از ۳`
                  : "میکسین رزرو و نوبت دهی"}
              </span>
              <h2>
                {mode === "signup"
                  ? "ساخت حساب"
                  : mode === "login"
                    ? "ورود به حساب"
                    : step === 1
                      ? "سالن شما چه خدماتی ارائه می دهد؟"
                      : step === 2
                        ? "چه امکاناتی در سالن دارید؟"
                        : "مشخصات سایت سالن"}
              </h2>
              {mode === "onboarding" && (
                <progress value={step} max={3} aria-label="مراحل ساخت سایت" />
              )}
              <form onSubmit={submit}>
                {mode !== "onboarding" ? (
                  <>
                    {mode === "signup" && (
                      <label>
                        نام شما
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          autoComplete="name"
                          required
                          minLength={2}
                          maxLength={80}
                        />
                      </label>
                    )}
                    <label>
                      ایمیل
                      <input
                        type="email"
                        dir="ltr"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                        maxLength={180}
                      />
                    </label>
                    <label>
                      رمز عبور
                      <div className="mx-password">
                        <input
                          type={visible ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={
                            mode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          required
                          minLength={mode === "signup" ? 10 : 1}
                          maxLength={128}
                        />
                        <button
                          type="button"
                          onClick={() => setVisible(!visible)}
                        >
                          {visible ? "پنهان" : "نمایش"}
                        </button>
                      </div>
                      {mode === "signup" && (
                        <small>
                          دست کم ۱۰ کاراکتر؛ از رمز حساب های اصلی ات استفاده
                          نکن.
                        </small>
                      )}
                    </label>
                  </>
                ) : step === 1 ? (
                  <>
                    <fieldset><legend>پذیرش سالن</legend><div className="mx-choice-grid">{audiences.map(a=><Choice key={a.id} selected={accepted.includes(a.id)} onClick={()=>{const next=accepted.includes(a.id)?accepted.filter(id=>id!==a.id):[...accepted,a.id];setAccepted(next);const allowed=beautyServiceOptions(next);setServiceIds(serviceIds.filter(id=>allowed.some(s=>s.id===id)));}}>{a.label}</Choice>)}</div></fieldset>
                    {categories.filter(c=>c.active && beautyServiceOptions(accepted).some(s=>s.category===c.id)).map(category=><fieldset key={category.id}><legend><CategoryIcon category={category.id} size={22}/>{category.label}</legend><div className="mx-choice-grid">{beautyServiceOptions(accepted).filter(service=>service.category===category.id && availableForNewSetup(service,accepted)).map(service=><Choice key={service.id} selected={serviceIds.includes(service.id)} onClick={()=>setServiceIds(toggle(serviceIds,service.id))}>{service.label}</Choice>)}</div></fieldset>)}
                  </>
                ) : step === 2 ? (
                  <>
                    <p>امکانات موجود را انتخاب کن؛ بعدا هم قابل تغییرند.</p>
                    <div className="mx-choice-grid">
                      {beautyAmenities.map((f) => (
                        <button
                          type="button"
                          key={f}
                          className={
                            "mx-choice " +
                            (facilities.includes(f) ? "selected" : "")
                          }
                          aria-pressed={facilities.includes(f)}
                          onClick={() => setFacilities(toggle(facilities, f))}
                        >
                          {f}
                          {facilities.includes(f) && (
                            <Icon name="check" size={16} />
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <label>
                      نام سالن
                      <input
                        value={clubName}
                        onChange={(e) => setClubName(e.target.value)}
                        required
                        minLength={2}
                        maxLength={120}
                      />
                    </label>
                    <label>
                      نام سایت
                      <input
                        dir="ltr"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value.toLowerCase())}
                        placeholder="my-salon"
                        pattern="[a-z][a-z0-9-]{2,30}"
                        required
                      />
                      <small>۳ تا ۳۱ حرف انگلیسی، عدد یا خط تیره؛ با حرف شروع شود.</small>
                      <small className="mx-site-url-preview" dir="ltr">/sites/beauty/{slug || "my-salon"}</small>
                    </label>
                    <LocationPicker value={location} onChange={setLocation} />
                    <div className="mx-inline-note">
                      <Icon name="world" size={19} />
                      سایتت با نام و آدرس انتخابی خودت ساخته می شود. اتصال دامنه
                      شخصی در این نمونه فعال نیست.
                    </div>
                  </>
                )}
                {error && (
                  <p className="mx-error" role="alert">
                    {error}
                  </p>
                )}
                <div className="mx-form-actions">
                  {mode === "onboarding" && step > 1 && (
                    <button
                      type="button"
                      className="mx-outline"
                      onClick={() => {
                        setStep(step - 1);
                        setError("");
                      }}
                    >
                      مرحله قبل
                    </button>
                  )}
                  <button className="mixin-primary" disabled={busy}>
                    {busy
                      ? "در حال انجام..."
                      : mode === "signup"
                        ? "ساخت حساب و شروع رایگان"
                        : mode === "login"
                          ? "ورود به پنل"
                          : step === 3
                            ? "ساخت سایت و ورود به پنل"
                            : "ادامه"}
                    <Icon name="chevron" size={18} />
                  </button>
                </div>
              </form>
              {mode !== "onboarding" && (
                <p className="mx-entry-switch">
                  {mode === "signup" ? "قبلا حساب ساخته ای؟" : "حساب نداری؟"}{" "}
                  <Link
                    href={mixinPath(mode === "signup" ? "/mixin/login" : "/mixin/signup")}
                  >
                    {mode === "signup" ? "وارد شو" : "رایگان شروع کن"}
                  </Link>
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
