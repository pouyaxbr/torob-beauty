"use client";
import { useEffect, useRef, useState } from "react";
import brand from "../../assets/brand/torob-beauty.svg";
import mono from "../../assets/brand/torob-beauty-mono.svg";
import Icon from "../discovery/icon";
import CategoryIcon from "./category-icon";
import DatePicker from "../discovery/date-picker";
import VisitorLogin, { type Visitor } from "../mixin/visitor-login";
import { bookingDateAllowed, todayTehran } from "../../lib/booking/calendar";
import { number, shiftDate } from "../../lib/booking/catalog";
import {
  audiences,
  categories,
  publicServicesFor,
  type BeautySelection,
} from "../../lib/beauty/catalog";
import BeautyResults from "./results";
import {useBeautyInventory} from "./use-beauty-inventory";
import BeautyFooter from "../discovery/footer";
import DateNavigation from "../discovery/date-navigation";
import { useResponsiveRibbon } from "../discovery/use-responsive-ribbon";
import { daySummary } from "../../lib/beauty/demo";
export default function BeautyDiscovery({ today: initialToday }: { today: string }) {
  const inventory=useBeautyInventory();
  const today = inventory.serverNow ? todayTehran(inventory.serverNow) : initialToday;
  const [selection, setSelection] = useState<BeautySelection>({
    audience: null,
    category: null,
    serviceId: null,
    date: today,
  });
  const [step, setStep] = useState(1),
    [dark, setDark] = useState(false),
    [review, setReview] = useState(false),
    [login, setLogin] = useState(false),
    [user, setUser] = useState<Visitor | null>(null);
  const [urlReady,setUrlReady]=useState(false);
  const applyingHistory=useRef(false);
  useEffect(()=>{
    function read() {
      const q = new URLSearchParams(location.search);
      const audience = q.get("audience"), category = categories.find(item => item.id === q.get("category") && item.active);
      applyingHistory.current = true;
      if ((audience === "women" || audience === "men") && category) {
        const requested = q.get("date") ?? "";
        const date = bookingDateAllowed(requested, 30, today) ? requested : today;
        if (date !== requested) {
          q.set("date", date);
          history.replaceState(history.state, "", location.pathname + "?" + q);
        }
        setSelection({ audience, category: category.id, date, serviceId: null });
        setReview(true);
      } else {
        setReview(false);
        setStep(1);
        setSelection(current => current.date < today ? { ...current, date: today } : current);
      }
      window.scrollTo({top:0,behavior:"instant"});
    }
    read();
    setUrlReady(true);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [today]);
  useEffect(()=>{if(!urlReady)return;if(applyingHistory.current){applyingHistory.current=false;return;}const next=review&&selection.audience&&selection.category?'/search?'+new URLSearchParams({audience:selection.audience,category:selection.category,date:selection.date}):'/';if(location.pathname+location.search!==next)history.pushState(null,'',next);},[urlReady,review,selection.audience,selection.category,selection.date]);
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[review,step]);
  const rail = useRef<HTMLDivElement>(null),
    header = useRef<HTMLElement>(null),
    root = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!header.current) return;
    const observer = new ResizeObserver(() =>
      root.current?.style.setProperty(
        "--discovery-header-height",
        `${header.current?.getBoundingClientRect().height || 0}px`,
      ),
    );
    observer.observe(header.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);
  useResponsiveRibbon(
    header,
    review,
    `${selection.category}-${selection.audience}-${selection.date}`,
  );
  useEffect(() => {
    try {
      setDark(
        (localStorage.getItem("torob-appearance") ||
          localStorage.getItem("torob-discovery-appearance")) === "dark",
      );
    } catch {}
  }, []);
  function theme() {
    setDark(!dark);
    try {
      localStorage.setItem("torob-appearance", dark ? "light" : "dark");
    } catch {}
  }
  const category = categories.find((c) => c.id === selection.category);
  const valid =
    step === 1
      ? !!selection.audience
      : step === 2
        ? !!category?.active
        : !!selection.date;
  const questions = [
    "خدمات بانوان را می خواهی یا آقایان؟",
    "دنبال کدام دسته از خدمات هستی؟",
    "برای چه روزی می خواهی نوبت بگیری؟",
  ];
  return (
    <div
      ref={root}
      className="discovery-app beauty-app"
      data-mode={dark ? "dark" : "light"}
    >
      <a className="skip-link" href="#discovery">
        رفتن به انتخاب خدمت
      </a>
      <header ref={header} className="discovery-header is-sticky">
        <div className="header-inner">
          <a href="/" className="discovery-brand" aria-label="صفحه اصلی ترب بیوتی">
            <img
              src={dark ? mono.src : brand.src}
              width={44}
              height={44}
              alt=""
            />
            <div>
              <strong>
                ترب <span>بیوتی</span>
              </strong>
            </div>
          </a>
          <div className="header-actions">
            <button
              type="button"
              className="icon-button theme-button"
              onClick={theme}
              aria-label={dark ? "حالت روشن" : "حالت تاریک"}
            >
              <Icon name={dark ? "sun" : "moon"} />
            </button>
            <button
              type="button"
              className="account-button"
              aria-label={user ? "حساب کاربری" : "ورود و ثبت‌نام"}
              onClick={() => setLogin(true)}
            >
              <Icon name="user" size={19} />
              <span>{user ? user.name : "ورود و ثبت‌نام"}</span>
            </button>
          </div>
          {review && (
            <div className="header-discovery">
              <div className="search-summary">
                <div className="summary-choices">
                  <button
                    type="button"
                    onClick={() => {
                      setReview(false);
                      setStep(1);
                    }}
                  >
                    {audiences.find((a) => a.id === selection.audience)?.label}
                  </button>
                  <Icon
                    name="chevron"
                    size={14}
                    className="breadcrumb-separator"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setReview(false);
                      setStep(2);
                    }}
                  >
                    {category?.label}
                  </button>
                </div>
                <DateNavigation
                  today={today}
                  maxDate={shiftDate(today, 30)}
                  value={selection.date}
                  onChange={(date) => setSelection({ ...selection, date })}
                  slotLabel="نوبت"
                  summaryForDate={(date) => daySummary(selection, date,undefined,undefined,inventory.venues)}
                />
              </div>
            </div>
          )}
        </div>
      </header>
      <main className="discovery-main" id="discovery">
        {!review && (
          <div className="intro">
            <div>
              <h1>خدمات زیبایی</h1>
              <p>خدمت مورد نظرت را انتخاب کن و نوبت بگیر.</p>
            </div>
          </div>
        )}
        {!review ? (
          <>
            <div className="search-progress">
              <span>مرحله {number(step)} از ۳</span>
              <progress max={3} value={step} aria-label="مراحل انتخاب" />
            </div>
            <section
              className="selection-panel"
              aria-label="انتخاب خدمات زیبایی"
            >
              <div className="section-heading">
                <h2>{questions[step - 1]}</h2>
                {step === 2 && (
                  <div className="slider-controls">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="دسته های قبلی"
                      onClick={() =>
                        rail.current?.scrollBy({
                          left: 250,
                          behavior: "smooth",
                        })
                      }
                    >
                      <Icon name="chevron" size={17} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="دسته های بعدی"
                      onClick={() =>
                        rail.current?.scrollBy({
                          left: -250,
                          behavior: "smooth",
                        })
                      }
                    >
                      <Icon
                        name="chevron"
                        size={17}
                        style={{ transform: "rotate(180deg)" }}
                      />
                    </button>
                  </div>
                )}
              </div>
              {step === 1 && (
                <div className="service-options">
                  {audiences.map((a) => (
                    <button
                      type="button"
                      key={a.id}
                      className={
                        "service-option " +
                        (selection.audience === a.id ? "selected" : "")
                      }
                      aria-pressed={selection.audience === a.id}
                      onClick={() =>
                        setSelection({
                          ...selection,
                          audience: a.id,
                          category:
                            selection.audience === a.id
                              ? selection.category
                              : null,
                          serviceId:
                            selection.audience === a.id
                              ? selection.serviceId
                              : null,
                        })
                      }
                    >
                      <span className="service-radio" />
                      <strong>{a.label}</strong>
                      <Icon name={a.icon} size={26} />
                    </button>
                  ))}
                </div>
              )}
              {step === 2 && (
                <div
                  className="sports-rail"
                  ref={rail}
                  aria-label="دسته های خدمات زیبایی"
                >
                  {categories
                    .filter(
                      (c) =>
                        !c.active ||
                        publicServicesFor(selection.audience, c.id).length,
                    )
                    .map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        className={
                          "discovery-option " +
                          (selection.category === c.id ? "selected" : "") +
                          (!c.active ? " coming" : "")
                        }
                        disabled={!c.active}
                        aria-pressed={selection.category === c.id}
                        onClick={() =>
                          setSelection({
                            ...selection,
                            category: c.id,
                            serviceId:
                              selection.category === c.id
                                ? selection.serviceId
                                : null,
                          })
                        }
                      >
                        <span className="discovery-symbol">
                          <CategoryIcon category={c.id} />
                        </span>
                        <strong>{c.label}</strong>
                        <span className="discovery-sub">
                          {!c.active && (
                            <span className="soon-label">به زودی</span>
                          )}
                        </span>
                        {selection.category === c.id && (
                          <span className="selected-dot">
                            <Icon name="check" size={12} />
                          </span>
                        )}
                      </button>
                    ))}
                </div>
              )}
              {step === 3 && (
                <div className="schedule-section">
                  <div className="schedule-fields">
                    <div className="date-field">
                      <DatePicker
                        today={today}
                        maxDate={shiftDate(today, 30)}
                        slotLabel="نوبت"
                        summaryForDate={(date) => daySummary(selection, date,undefined,undefined,inventory.venues)}
                        value={selection.date}
                        onChange={(date) =>
                          setSelection({ ...selection, date })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
              <div className="wizard-actions">
                {step > 1 && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setStep(step - 1)}
                  >
                    مرحله قبل
                  </button>
                )}
                <button
                  type="button"
                  className={step === 3 ? "find-button" : "primary-button"}
                  disabled={!valid}
                  onClick={() =>
                    step === 3 ? setReview(true) : setStep(step + 1)
                  }
                >
                  {step === 3 && <Icon name="search" size={20} />}{" "}
                  {step === 3 ? "نمایش سالن ها" : "ادامه"}
                </button>
              </div>
            </section>
          </>
        ) : (
          <>{inventory.error && <div className="catalog-status" role="alert">{inventory.error}<button type="button" className="text-button" onClick={()=>void inventory.refresh()}>تلاش دوباره</button></div>}<BeautyResults
            key={`${selection.audience}-${selection.category}`}
            selection={selection}
            venues={inventory.venues}
            onRefresh={inventory.refresh}
            user={user}
            dark={dark}
            onLogin={()=>setLogin(true)}
            onSelection={setSelection}
            today={today}
            onNotify={setMessage}
          /></>
        )}
        <BeautyFooter mixinBase={process.env.NEXT_PUBLIC_MIXIN_URL || ""} onCategory={id=>{const category=categories.find(c=>c.id===id);if(!category?.active)return;setSelection({...selection,category:category.id,serviceId:null});if(!selection.audience){setReview(false);setStep(1);}else setReview(true);window.scrollTo({top:0,behavior:"smooth"});}}/>
      </main>
      {message && (
        <div className="beauty-toast" role="status">
          <Icon name="alert" size={18} />
          <span>{message}</span>
          <button
            className="icon-button"
            aria-label="بستن پیام"
            onClick={() => setMessage("")}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      <VisitorLogin
        torob
        open={login}
        user={user}
        onUser={setUser}
        onClose={() => setLogin(false)}
      />
    </div>
  );
}
