"use client";
import BookingWordmark from "./booking-wordmark";
import {mixinPath} from "../../lib/mixin-path";
import {salonPath} from "../../lib/beauty/site";

import {beautyPanelData} from "../../lib/beauty/appointments";
import {beautySetup} from "../../lib/beauty/mixin";

import { useEffect, useState, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon, { type IconName } from "../discovery/icon";
import { ToastProvider, useToast } from "./toasts";
import Staff from "./staff";
import BeautyServices from "./beauty-services";
import BeautyCalendar from "./beauty-calendar";
import {PanelLoading,SaveIndicator} from "./loading";
import { ConfirmDialog } from "./modal";
import CommerceSetup from "./commerce-setup";
import Discounts from "./discounts";
import SalonReviews from "./salon-reviews";
import Profile from "./profile";
import brand from "../../assets/brand/torob-beauty.svg";
import {
  themeColors,
  type SiteAppearance,
} from "../../lib/booking/calendar";
import SalonSettings from "./settings";
import Orders from "./orders";
import { AppointmentManager } from "./appointment-manager";
import { useTenantInventory } from "./use-tenant-inventory";
import { orderTotal,venueOrders } from "../../lib/booking/orders";
import {bookingOrders} from "../../lib/beauty/booking-orders";
import {suggestedStarts} from "../../lib/beauty/slot-display";
import { managedSlots } from "../../lib/booking/demo-inventory";
import { number, price } from "../../lib/booking/catalog";
import { persianDigits } from "../../lib/shared/numbers";
import { trialPeriod, type MixinAccount } from "../../lib/booking/mixin-model";
const navigation: { id: string; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "داشبورد", icon: "dashboard" },
  { id: "orders", label: "سفارشات", icon: "orders" },
  { id: "sessions", label: "مدیریت نوبت ها", icon: "clock" },
  { id: "courts", label: "متخصصان", icon: "user" },
  { id: "services", label: "خدمات", icon: "services" },
  { id: "calendar", label: "تقویم‌ها", icon: "calendar" },
  { id:"discounts",label:"کد تخفیف‌ها",icon:"discount" },
  { id:"reviews",label:"نظرات کاربران",icon:"reviews" },
  { id: "settings", label: "تنظیمات", icon: "settings" },
];
export default function MixinWorkspace() {
  const router = useRouter();
  const [account, setAccount] = useState<MixinAccount | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/mixin/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((v) => {
        if (!v.account) router.replace(mixinPath("/mixin/login"+(new URLSearchParams(window.location.search).get("section")==="connection"?"?next=connection":"")));
        else if (!v.account.venueId) router.replace(mixinPath("/mixin/onboarding"));
        else setAccount(v.account);
      })
      .catch(() =>
        setError("ارتباط با حساب برقرار نشد؛ صفحه را دوباره باز کن."),
      );
  }, [router]);
  if (!account) return <PanelLoading frame label="در حال دریافت حساب" error={error} onRetry={()=>window.location.reload()}/>;
  return (
    <ToastProvider>
      <TenantConsole account={account} />
    </ToastProvider>
  );
}
function TenantConsole({ account }: { account: MixinAccount }) {
  const notify = useToast();
  const [user, setUser] = useState(account);
  const [siteMenuOpen, setSiteMenuOpen] = useState(false),
    [draftAppearance, setDraftAppearance] = useState<SiteAppearance | null>(
      null,
    );
  const router = useRouter(),
    client = useTenantInventory(),
    { data, ready, pending, error, refresh, save } = client;
  const [section, setSection] = useState("dashboard"),
    [menuOpen, setMenuOpen] = useState(false),
    [profileOpen, setProfileOpen] = useState(false);
  const [guideExpanded, setGuideExpanded] = useState(true);
  const [settingsTarget, setSettingsTarget] = useState<"" | "booking-rules" | "facilities" | "torob-connection">("");
  useEffect(()=>{const params=new URLSearchParams(window.location.search);if(params.get("section")==="discounts")setSection("discounts");if(params.get("section")==="services")setSection("services");if(params.get("section")==="connection"){setSection("settings");setSettingsTarget("torob-connection");}},[]);
  const [disconnectOpen,setDisconnectOpen]=useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false), [logoutBusy, setLogoutBusy] = useState(false);
  useEffect(() => { if (client.account) setUser(client.account); }, [client.account]);
  const profileRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (section !== "settings") setDraftAppearance(null);
    document.querySelector(".mx-console-main")?.scrollTo({top:0,behavior:"instant"});
    window.scrollTo({top:0,behavior:"instant"});
  }, [section]);
  useEffect(() => {
    if (section !== "settings" || !settingsTarget) return;
    const target = document.getElementById("mixin-" + settingsTarget);
    if (!target) return;
    const header = document.querySelector(".mx-console-header");
    target.style.scrollMarginTop = `${(header?.getBoundingClientRect().height || 0) + 20}px`;
    target.scrollIntoView({ block: "start", behavior: "instant" });
    target.focus({ preventScroll: true });
    setSettingsTarget("");
  }, [section, settingsTarget, data.venues.length]);
  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".mx-club-switch"))
        setSiteMenuOpen(false);
      if (!profileRef.current?.contains(e.target as Node))
        setProfileOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setProfileOpen(false);
        setSiteMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (!menuOpen || !matchMedia("(max-width:700px)").matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);
  const venue = data.venues[0];
  if (!venue) return <PanelLoading frame error={error} onRetry={()=>void refresh()}/>;
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tehran"}).format(new Date(data.serverNow??Date.now()));
  const setup=beautySetup(venue.beauty),bookingData=beautyPanelData(data),bookingVenue=bookingData.venues.find(v=>v.id===venue.id)!;
  const slots = bookingVenue.courts.flatMap((c) =>
    managedSlots(bookingData, bookingVenue, today, c.sport, c.id).map((slot) => ({
      ...slot,
      courtId: c.id,
      courtName: c.name,
    })),
  );
  const canManage=bookingVenue.courts.length>0 && (setup.calendars.length>0 || Object.values(bookingData.schedules).some(rows=>rows.some(s=>s.state!=="open")));
  const nextSetup=!setup.staff.length ? {title:"اول متخصصان سالن را اضافه کن",button:"افزودن متخصص",section:"courts"} : !setup.serviceIds.length ? {title:"اول خدمات سالن را اضافه کن",button:"افزودن خدمات",section:"services"} : {title:"اول برنامه هفتگی را مشخص کن",button:"افزودن تقویم",section:"calendar"};
  const readyCalendar=setup.calendars.some(c=>c.staffIds.some(id=>setup.staff.some(p=>p.id===id&&p.active))&&(setup.scheduleMode?setup.offerings?.some(o=>c.staffIds.includes(o.staffId)&&!setup.disabledServiceIds.includes(o.serviceId)):c.serviceIds.some(id=>!setup.disabledServiceIds.includes(id))));
  const dashboardSlots=slots.filter(s=>new Date(`${today}T${s.time}:00+03:30`).getTime()+s.duration*60000>(data.serverNow ?? Date.now()) && (s.state!=="open" || !s.expired));
  const registeredToday=bookingOrders(venueOrders(bookingData,venue.id)).filter(o=>o.createdAt&&new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran'}).format(new Date(o.createdAt))===today);
  const reserved = slots.filter((s) => s.state === "reserved"),
    open = slots.filter((s) => s.state === "open" && !s.expired);
  const steps = [
    {done:/^09\d{9}$/.test(user.phone || ""),title:"تکمیل اطلاعات کاربری",section:"profile"},
    {done:setup.staff.length>0,title:"افزودن متخصصان سالن",section:"courts"},
    {done:setup.serviceIds.length>0&&(!setup.scheduleMode||setup.serviceIds.filter(id=>!setup.disabledServiceIds.includes(id)).every(id=>setup.offerings?.some(o=>o.serviceId===id))),title:"تعیین خدمات، قیمت و مدت",section:"services"},
    {done:setup.calendars.length>0,title:"تعیین ساعت کاری متخصصان",section:"calendar"},
    {done:!!venue.settingsCompletedAt,title:"شخصی سازی تنظیمات سایت",section:"settings"},
    {done:!!venue.published && !!venue.commerceReadiness?.enamadVerified && !!venue.commerceReadiness?.gatewayVerified,title:"انتشار سایت اختصاصی",section:"settings",hint:"پس از تایید اینماد و درگاه پرداخت"},
    {done:venue.torobStatus==="connected",title:"اتصال به ترب بیوتی",section:"settings",tag:"رزرو بیشتر از ترب"},
  ];
  const { remaining, totalDays: trialTotalDays } = trialPeriod(client.account || user, venue,data.serverNow ?? Date.now());
  async function act(action: Parameters<typeof save>[0], success: string) {
    try {
      await save(action);
      notify(success);
      return true;
    } catch (e) {
      notify((e as Error).message, "error");
      return false;
    }
  }
  async function logout() {
    setLogoutBusy(true);
    try {
      const response = await fetch("/api/mixin/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (!response.ok) throw Error("خروج انجام نشد؛ دوباره تلاش کن.");
      router.replace(mixinPath("/mixin/login")); router.refresh();
    } catch (error) { notify((error as Error).message, "error"); }
    finally { setLogoutBusy(false); }
  }
  const appearance = (section === "settings" ? draftAppearance : null) ||
    venue.appearance || { mode: "light", color: "red" };
  const palette =
    themeColors.find((c) => c.id === appearance.color) || themeColors[0];
  return (
    <div
      className="mx-console"
      dir="rtl"
      data-theme={appearance.mode}
      aria-busy={pending}
      style={
        {
          "--accent": palette[appearance.mode],
          "--accent-hover":
            appearance.mode === "dark" ? palette.darkHover : palette.lightHover,
          "--on-accent":
            appearance.mode === "dark" ? "#161c29" : palette.lightText,
        } as CSSProperties
      }
    >
      {pending && <SaveIndicator/>}
      <ConfirmDialog open={disconnectOpen} title="قطع اتصال به ترب بیوتی" label="قطع اتصال" message="با قطع اتصال، نمایش در ترب و کد تخفیف آن غیرفعال می شوند و روزهای تشویقی از اعتبار اشتراک کم می شوند. سایت و رزروهای ثبت شده باقی می مانند." pending={pending} onClose={()=>setDisconnectOpen(false)} onConfirm={async()=>{if(await act({type:"site-status",venueId:venue.id,torobStatus:"off"},"اتصال به ترب بیوتی قطع شد."))setDisconnectOpen(false);}}/>
      <ConfirmDialog open={logoutOpen} title="خروج از حساب" message="از حساب کاربری خارج می شوی؟ برای ورود دوباره به ایمیل و رمز عبور نیاز داری." label="خروج از حساب" pending={logoutBusy} onClose={() => setLogoutOpen(false)} onConfirm={logout}/>
      {menuOpen && (
        <button
          className="mx-menu-backdrop"
          aria-label="بستن منوی مدیریت"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="mixin-sidebar"
        aria-label="منوی مدیریت"
        className={"mx-console-nav " + (menuOpen ? "is-open" : "")}
      >
        <div className="mx-sidebar-heading">
          <button
            className="mx-rail-toggle mx-outline"
            aria-label="باز و بسته کردن منو"
            aria-expanded={menuOpen}
            aria-controls="mixin-sidebar"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name="menu" size={20} />
          </button>
          <Link className="mx-wordmark" href={mixinPath('/mixin')}>
            <BookingWordmark /><small aria-hidden="true">رزرو و نوبت‌دهی</small>
          </Link>
        </div>
        <div className="mx-club-switch">
          <button
            className="mx-collapsed-club"
            aria-label={"باز کردن منوی " + venue.name}
            title={venue.name}
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="world" size={22} />
          </button>
          <Icon name="world" />
          <div>
            <button
              className="mx-workspace-trigger"
              aria-expanded={siteMenuOpen}
              onClick={() => setSiteMenuOpen(!siteMenuOpen)}
            >
              <span className="mx-workspace-name" title={venue.name}>
                {venue.name}
              </span>
              <Icon
                name="chevron"
                size={16}
                className={
                  "mx-disclosure-arrow " + (siteMenuOpen ? "is-open" : "")
                }
              />
            </button>
            {siteMenuOpen && (
              <div className="mx-workspace-menu">
                <span className="mx-current-site">
                  <Icon name="check" size={15} />
                  {venue.name}
                </span>
                <Link href={mixinPath('/mixin#plans')}>
                  <Icon name="plus" size={17} />
                  افزودن سایت جدید
                </Link>
              </div>
            )}
          </div>
        </div>
        <nav>
          {navigation.map((n) => (
            <button
              key={n.id}
              className={section === n.id ? "active" : ""}
              aria-current={section === n.id ? "page" : undefined}
              aria-label={n.label}
              title={n.label}
              onClick={() => {
                setSection(n.id);
                setMenuOpen(false);
                setSiteMenuOpen(false);
              }}
            >
              <Icon name={n.icon} size={20} />
              <span className="mx-nav-label">{n.label}</span>
              {n.id === "connect" && venue.torobStatus === "connected" && (
                <span className="mx-online-dot" />
              )}
            </button>
          ))}
        </nav>
        <div className="mx-nav-bottom">
          <div className="mx-nav-plan">
            <button
              className="mx-collapsed-plan"
              aria-label={number(remaining) + " روز باقی مانده؛ باز کردن منو"}
              onClick={() => setMenuOpen(true)}
            >
              <span
                className="mx-plan-ring"
                role="progressbar"
                aria-label="روزهای باقی مانده اشتراک"
                aria-valuenow={Math.min(trialTotalDays, remaining)}
                aria-valuemin={0}
                aria-valuemax={trialTotalDays}
              >
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle
                    className="mx-plan-ring-track"
                    cx="24"
                    cy="24"
                    r="19"
                  />
                  <circle
                    className="mx-plan-ring-value"
                    cx="24"
                    cy="24"
                    r="19"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={
                      100 - (Math.min(trialTotalDays, remaining) / trialTotalDays) * 100
                    }
                  />
                  <text
                    x="24"
                    y="24"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {number(remaining)}
                  </text>
                </svg>
              </span>
            </button>
            <span className="mx-plan-detail mx-plan-title">پلن نوبت دهی</span>
            <strong className="mx-plan-detail">
              {number(remaining)} روز باقی مانده
            </strong>
            <progress
              className="mx-plan-detail"
              aria-label="روزهای باقی مانده اشتراک"
              value={Math.min(trialTotalDays, remaining)}
              max={trialTotalDays}
            />
            <Link className="mx-plan-detail" href={mixinPath('/mixin#plans')}>
              {remaining?"مشاهده تعرفه ها":"تمدید اشتراک"} <Icon name="external" size={14} />
            </Link>
          </div>
          <button
            className="mx-sidebar-logout"
            aria-label="خروج از حساب کاربری"
            title="خروج از حساب کاربری"
            onClick={() => { setProfileOpen(false); setLogoutOpen(true); }}
          >
            <Icon name="logout" size={18} />
            <span className="mx-nav-label">خروج از حساب کاربری</span>
          </button>
        </div>
      </aside>
      <div className="mx-console-main">
        <header className="mx-console-header">
          <div>
            <span>پنل مدیریت سالن</span>
            <h1>
              {section === "profile"
                ? "اطلاعات کاربری"
                : navigation.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <div className="mx-header-actions">
            <Link
              className="mx-outline mx-view-site"
              href={salonPath(venue)}
              target="_blank"
            >
              مشاهده سایت
              <Icon name="external" size={17} />
            </Link>
            <div className="mx-profile-wrap" ref={profileRef}>
              <button
                className="mx-console-account"
                aria-label="حساب کاربری"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <span className="mx-avatar">{user.name.slice(0, 1)}</span>
                <span>
                  {user.name}
                  <small>{user.email}</small>
                </span>
                <Icon
                  name="chevron"
                  size={16}
                  className={
                    "mx-disclosure-arrow " + (profileOpen ? "is-open" : "")
                  }
                />
              </button>
              {profileOpen && (
                <div className="mx-profile-popover">
                  <strong>{user.name}</strong>
                  <small dir="ltr">{user.email}</small>
                  <button
                    onClick={() => {
                      setSection("profile");
                      setProfileOpen(false);
                    }}
                  >
                    <Icon name="user" size={17} />
                    اطلاعات کاربری
                  </button>
                  <Link href={mixinPath('/mixin#plans')}>
                    <Icon name="calendar" size={17} />
                    اشتراک و تعرفه ها
                  </Link>
                  <button onClick={() => { setProfileOpen(false); setLogoutOpen(true); }}>
                    <Icon name="logout" size={17} />
                    خروج از حساب
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div
          className={
            "mx-console-body" +
            (section === "dashboard" ? " mx-dashboard-body" : "")
          }
        >
          {section === "dashboard" && (
            <div className="mx-trial-banner">
              <Icon name="calendar" size={20} />
              <span>
                {remaining ? <><b>{number(remaining)} روز</b> از {venue.subscription?"اشتراک":"دوره رایگان"} باقی مانده</> : <b>اعتبار اشتراک تمام شده؛ وقت تمدید است</b>}
              </span>
              <Link href={mixinPath('/mixin#plans')}>مشاهده پلن رزرو</Link>
            </div>
          )}
          {error && (
            <p className="mx-error" role="alert">
              {error}
              <button onClick={() => void refresh()}>تلاش دوباره</button>
            </p>
          )}
          {section === "dashboard" && (
            <>
              {!steps.every((step) => step.done) && (
                <section className="mixin-panel mx-dashboard-setup">
                  <div className="mx-panel-title mx-guide-heading">
                    <h2>راهنمای شروع</h2>
                    <span className="mx-badge">
                      {number(steps.filter((step) => step.done).length)} از{" "}
                      {number(steps.length)}
                    </span>
                    <button type="button" className="mx-outline mx-guide-toggle" aria-label="باز و بسته کردن راهنمای شروع" aria-expanded={guideExpanded} aria-controls="mixin-start-guide" onClick={() => setGuideExpanded(!guideExpanded)}>
                      <Icon name="chevron" size={18} style={{transform:guideExpanded ? "rotate(-90deg)" : "rotate(90deg)"}} />
                    </button>
                  </div>
                  <div id="mixin-start-guide" hidden={!guideExpanded}>
                  {steps.map((step, index) => (
                    <button
                      className="mx-setup-step"
                      key={step.title}
                      onClick={() => {setSection(step.section);if(step.section==="settings")setSettingsTarget("tag" in step ? "torob-connection" : "");}}
                    >
                      <span className={step.done ? "done" : ""}>
                        {step.done ? (
                          <Icon name="check" size={18} />
                        ) : (
                          number(index + 1)
                        )}
                      </span>
                      <div className="mx-setup-copy"><b>{step.title}</b>{"hint" in step && <small>{step.hint}</small>}{"tag" in step && <span className="mx-connection-incentives"><em className="mx-badge success">تمدید ۳۰ روزه رایگان</em><em className="mx-badge mx-growth-tag">{step.tag}</em></span>}</div>
                      <Icon name="chevron" size={16} />
                    </button>
                  ))}
                  </div>
                </section>
              )}
              <div className="mx-stat-grid">
                {[
                  {
                    label: "متخصصان سالن",
                    value: number(setup.staff.length),
                    icon: "user" as const,
                  },
                  {
                    label: "نوبت آزاد باقی‌مانده امروز",
                    value: number([...new Set(open.map(s=>s.courtId))].flatMap(id=>suggestedStarts(open.filter(s=>s.courtId===id))).length),
                    icon: "calendar" as const,
                  },
                  {
                    label: "سفارش ثبت‌شده امروز",
                    value: number(registeredToday.length),
                    icon: "check" as const,
                  },
                  {
                    label: "مبلغ سفارش‌های امروز",
                    value: price(
                      registeredToday.filter(o=>o.orderStatus!=="cancelled").reduce((sum,s)=>sum+orderTotal(s),0),
                    ),
                    icon: "chart" as const,
                  },
                ].map((m) => (
                  <article key={m.label}>
                    <Icon name={m.icon} size={22} />
                    <span>{m.label}</span>
                    <strong>{m.value}</strong>
                  </article>
                ))}
              </div>
              <div className="mx-dashboard-grid mx-dashboard-activity">
                <Orders
                  venue={bookingVenue}
                  data={bookingData}
                  onSave={act}
                  pending={pending}
                  onCalendar={() => setSection("sessions")}
                  compact
                  onViewAll={() => setSection("orders")}
                />
                <section className="mixin-panel mx-dashboard-module">
                  <div className="mx-panel-title">
                    <div>
                      <h2>مدیریت نوبت ها</h2>
                      <p>نوبت های امروز</p>
                    </div>
                    <Icon name="clock" size={21} />
                  </div>
                  {dashboardSlots.length ? (
                    <div className="mx-dashboard-rows">
                      {[...dashboardSlots]
                        .sort(
                          (a, b) =>
                            a.time.localeCompare(b.time) ||
                            a.courtName.localeCompare(b.courtName),
                        )
                        .slice(0, 4)
                        .map((slot) => (
                          <div
                            className="mx-dashboard-row"
                            key={slot.courtId + "/" + slot.time}
                          >
                            <div>
                              <strong>{slot.courtName}</strong>
                              <span>ساعت {persianDigits(slot.time)}</span>
                            </div>
                            <span
                              className={"mx-badge mx-slot-tag " + slot.state}
                            >
                              {slot.state === "open"
                                ? "آزاد"
                                : slot.state === "reserved"
                                  ? "رزرو شده"
                                  : "بسته"}
                            </span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="mx-dashboard-empty">
                      <Icon name="calendar" size={28} />
                      <p>برای امروز نوبتی باقی نمانده.</p>
                    </div>
                  )}
                  <div className="mx-dashboard-module-footer">
                    <button
                      className="mixin-primary"
                      onClick={() =>
                        setSection(canManage ? "sessions" : nextSetup.section)
                      }
                    >
                      {canManage ? "همه نوبت ها" : nextSetup.button}
                      <Icon
                        name="chevron"
                        size={17}
                        style={{ transform: "rotate(180deg)" }}
                      />
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
          {section === "calendar" && <BeautyCalendar venue={venue} pending={pending} onSave={act} onSettings={()=>{setSettingsTarget("booking-rules");setSection("settings");}} onStaff={()=>setSection("courts")} onServices={()=>setSection("services")}/>}
          {section === "sessions" &&
            (canManage ? (
              <AppointmentManager
                key={venue.id}
                client={{...client,data:bookingData}}
              />
            ) : (
              <Empty
                title={nextSetup.title}
                text="نوبت ها از برنامه هفتگی هر متخصص و خدمت ساخته می شوند."
                button={nextSetup.button}
                onClick={() => setSection(nextSetup.section)}
              />
            ))}
          {section === "profile" && (
            <Profile account={user} onUpdate={setUser} />
          )}
          {section === "courts" && (
            <Staff venue={venue} pending={pending} onSave={act} />
          )}
          {section === "services" && <BeautyServices venue={venue} pending={pending} onSave={act} onCalendar={()=>setSection("calendar")}/>}
          {section === "discounts" && <Discounts venue={venue} account={client.account || user} pending={pending} onSave={act}/>}
          {section === "reviews" && <SalonReviews key={venue.id} venueId={venue.id} owner/>}
          {section === "orders" && (
            <Orders
              venue={bookingVenue}
              data={bookingData}
              onSave={act}
              pending={pending}
              onCalendar={() => setSection("sessions")}
            />
          )}
          {section === "settings" && (
            <>
              <section className="mixin-panel mx-publication-panel">
                <div className="mx-panel-title">
                  <div>
                    <h2>انتشار سایت</h2>
                    <p>
                      نمایش سایت برای کاربران را فعال یا غیرفعال کن.
                    </p>
                  </div>

                </div>
                <div className="mx-publication-row">
                  <a className="mx-publication-address" href={salonPath(venue)} target="_blank" rel="noreferrer"><Icon name="world" size={18}/><span dir="ltr">{salonPath(venue)}</span><Icon name="external" size={16}/></a>
                  <button type="button" className={"mx-toggle "+(venue.published ? "on" : "")} role="switch" aria-checked={!!venue.published} aria-label="انتشار سایت" disabled={pending || !ready} onClick={()=>void act({type:"site-status",venueId:venue.id,published:!venue.published},venue.published ? "سایت غیرفعال شد." : "سایت فعال شد.")}><span/>{venue.published ? "فعال" : "غیرفعال"}</button>
                </div>
                <CommerceSetup venue={venue} pending={pending} onSave={act}/>

              </section>
              <SalonSettings
                beauty
                key={venue.id}
                venue={venue}
                pending={pending}
                onSave={act}
                onAppearance={setDraftAppearance}
              >
                <section className="mx-connect-panel" id="mixin-torob-connection" tabIndex={-1}>
                  <div className="mx-connect-heading"><h3>اتصال به ترب بیوتی</h3><span className={"mx-badge "+(venue.torobStatus === "connected" ? "success" : "")}>{venue.torobStatus === "connected" ? "متصل در نمونه" : venue.torobStatus === "requested" ? "در انتظار تایید" : "متصل نیست"}</span></div>
                  <div className="mx-connection-incentives mx-connect-incentives"><span className="mx-badge success">تمدید ۳۰ روزه رایگان</span><span className="mx-badge mx-growth-tag">رزرو بیشتر از ترب</span></div>
                  <div className="mx-connect-symbol">
                    <BookingWordmark />
                    <Icon name="link" />
                    <strong>
                      <img src={brand.src} alt="" width={44} height={44} />
                      ترب بیوتی
                    </strong>
                  </div>
                  <p className="mx-connect-description">نوبت های سایتت در جستجوی ترب بیوتی نمایش داده می شوند؛ مدیریت خدمات و رزروها در همین پنل می ماند.</p>
                  <div className="mx-connect-checks">
                    <span>
                      <Icon
                        name={readyCalendar ? "check" : "close"}
                        size={18}
                      />
                      تقویم آماده نوبت دهی
                    </span>
                    <span>
                      <Icon
                        name={venue.published ? "check" : "close"}
                        size={18}
                      />
                      سایت سالن منتشر شده
                    </span>
                  </div>
                  <div className="mx-connect-actions"><a className="mx-outline mx-connect-view" href={process.env.NEXT_PUBLIC_BEAUTY_URL || process.env.NEXT_PUBLIC_SPORT_URL || "/"} target="_blank" rel="noreferrer"><Icon name="external" size={17}/>مشاهده ترب بیوتی</a>{venue.torobStatus==="connected" && <button type="button" className="mx-outline mx-connect-disconnect" aria-label="قطع اتصال به ترب بیوتی" title="قطع اتصال" disabled={pending} onClick={()=>setDisconnectOpen(true)}><Icon name="unlink" size={19}/></button>}</div>
                  {venue.torobStatus === "off" && (
                    <button
                      type="button"
                      className="mixin-primary"
                      disabled={
                        pending || !venue.published || !readyCalendar
                      }
                      onClick={() =>
                        void act(
                          {
                            type: "site-status",
                            venueId: venue.id,
                            torobStatus: "requested",
                          },
                          "درخواست اتصال آزمایشی ثبت شد.",
                        )
                      }
                    >
                      ارسال درخواست اتصال
                    </button>
                  )}
                  {venue.torobStatus === "requested" && (
                    <button
                      type="button"
                      className="mixin-primary"
                      disabled={pending}
                      onClick={() =>
                        void act(
                          {
                            type: "site-status",
                            venueId: venue.id,
                            torobStatus: "connected",
                          },
                          "اتصال آزمایشی فعال شد؛ سالن در نتایج ترب بیوتی نمایش داده می شود.",
                        )
                      }
                    >
                      شبیه سازی تایید اتصال
                    </button>
                  )}

                </section>
              </SalonSettings>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function Empty({
  title,
  text,
  button,
  onClick,
}: {
  title: string;
  text: string;
  button: string;
  onClick: () => void;
}) {
  return (
    <section className="mixin-panel mx-empty">
      <Icon name="calendar" size={44} />
      <h2>{title}</h2>
      <p>{text}</p>
      <button className="mixin-primary" onClick={onClick}>
        {button}
        <Icon name="plus" size={17} />
      </button>
    </section>
  );
}
