"use client";
import {todayTehran} from "../../lib/sport/club-calendar";
import { offerPrice,offerSubtotal } from "../../lib/sport/discounts";
import { serviceAvailable } from "../../lib/sport/mixin-model";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import brand from "../../../docs/assets/torob-beauty.svg";
import brandMono from "../../../docs/assets/torob-beauty-mono.svg";
import Court from "./court-preview";
import {DiscountRibbon,InstallmentBadge} from "./promotions";
import {installmentAvailable,matchesBookingBenefits} from "../../lib/sport/club-presentation";
import ExternalOffers from "./external-offers";
import ExternalPreview from "./external-preview";
import {externalRating,externalDayQuote,observedSlots} from "../../lib/crawler/catalog";
import {sourceNames} from "../../lib/crawler/types";
import ClubReviews,{RatingSummary} from "../mixin/club-reviews";
import { useResponsiveRibbon } from "./use-responsive-ribbon";
import { BrandLoader, ResultsSkeleton } from "./loading";
import Icon, { IconName } from "./icon";
import DatePicker from "./date-picker";
import DateNavigation from "./date-navigation";
import PriceRange from "./price-range";
import FilterChoices,{BookingBenefits} from "./filter-choices";
import TimeSlotGrid from "./time-slot-grid";
import FitItems from "./fit-items";
import { useDemoInventory } from "./use-demo-inventory";
import { publicManagedSlots as managedSlots } from "../../lib/sport/demo-inventory";
import EquipmentCarousel from "./equipment-carousel";
import SportFooter from "./footer";
import {
  clampPriceRange,
  adaptRangeToDay,
  availabilitySummary,
  summarizeSlots,
  matchesVenue,
  matchingCourts,
  matchesSlotWindow,
  clockLabel,
  minutesOf,
  type SlotWindow,
} from "../../lib/sport/filters";
import {
  Venue,
  Sport,
  Slot,
  price,
  number,
  dateLabel,
  shiftDate,
  sportLabel,
} from "../../lib/sport/catalog";

const VenueMap = dynamic(() => import("./venue-map"), {
  ssr: false,
  loading: () => (
    <div className="map-loading skeleton-block" role="status">
      <span className="sr-only">در حال آماده شدن نقشه تهران</span>
    </div>
  ),
});
const sports: {
  id: string;
  label: string;
  sub: string;
  icon: IconName;
  active: boolean;
}[] = [
  {
    id: "tennis",
    label: "تنیس",
    sub: "ورزش های راکتی",
    icon: "tennis",
    active: true,
  },
  {
    id: "padel",
    label: "پدل",
    sub: "ورزش های راکتی",
    icon: "padel",
    active: true,
  },
  {
    id: "fitness",
    label: "بدنسازی و فیتنس",
    sub: "بدنسازی، کراس فیت و…",
    icon: "fitness",
    active: false,
  },
  {
    id: "yoga",
    label: "یوگا و پیلاتس",
    sub: "یوگا و ریفورمر",
    icon: "yoga",
    active: false,
  },
  {
    id: "team",
    label: "ورزش های تیمی",
    sub: "فوتسال، والیبال، بسکتبال",
    icon: "team",
    active: false,
  },
  {
    id: "water",
    label: "ورزش های آبی",
    sub: "شنا و استخر",
    icon: "water",
    active: false,
  },
];
function CourtPhoto({src, color, sport, angle=0}: {src?:string;color:string;sport:Sport;angle?:number}) {
  const [failed,setFailed]=useState<string>();
  return src && failed!==src ? <img className="sport-court-photo" src={src.startsWith("https://")?src:"/api/mixin/image?id="+encodeURIComponent(src)} referrerPolicy="no-referrer" alt={"زمین " + sportLabel(sport)} onError={()=>setFailed(src)}/> : <Court color={color} sport={sport} angle={angle}/>;
}
function CourtGallery({
  color,
  sport,
  name,
  photos = [],
}: {
  photos?: string[];
  color: string;
  sport: Sport;
  name?: string;
}) {
  const [photo, setPhoto] = useState(0);
  const views = photos.length ? photos.map((_,i)=>`تصویر ${number(i+1)}`) : ["نمای کامل", "نمای نزدیک", "نمای کنار تور"];
  return (
    <div className="court-gallery">
      <div className="selected-court-picture">
        <CourtPhoto src={photos[Math.min(photo,views.length-1)]} color={color} sport={sport} angle={photo} />
        {name && <span className="court-picture-caption">{name}</span>}
        {!photos.length && <span className="gallery-sample-label">تصویر نمونه</span>}
        {views.length>1 && <><button type="button" className="mx-client-photo-prev" aria-label="عکس قبلی" onClick={()=>setPhoto((photo+views.length-1)%views.length)}><Icon name="chevron" size={20}/></button><button type="button" className="mx-client-photo-next" aria-label="عکس بعدی" onClick={()=>setPhoto((photo+1)%views.length)}><Icon name="chevron" size={20} style={{transform:"rotate(180deg)"}}/></button></>}
      </div>
      <div className="court-thumbnails" aria-label="تصاویر زمین">
        {views.map((view, index) => (
          <button
            key={view}
            aria-label={view}
            aria-pressed={photo === index}
            onClick={() => setPhoto(index)}
          >
            <CourtPhoto src={photos[index]} color={color} sport={sport} angle={index} />
          </button>
        ))}
      </div>
    </div>
  );
}
export default function Discovery({ today:initialToday,mixinBase="" }: { today: string;mixinBase?:string }) {
  const {
    data: inventory,
    ready: inventoryReady,
    error: inventoryError,
    refresh: refreshInventory,
  } = useDemoInventory();
  const venues = inventory.venues;
  const today = inventory.serverNow ? todayTehran(inventory.serverNow) : initialToday;
  const courtSlotsFor = (
    venue: Venue,
    date: string,
    sport: Sport,
    courtId: string,
  ) => managedSlots(inventory, venue, date, sport, courtId);
  const [sportId, setSportId] = useState<string | null>(null),
    [service, setService] = useState(false),
    [step, setStep] = useState(1);
  const [searchPending, startSearch] = useTransition();
  const [searchLoading, setSearchLoading] = useState(false);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [handoffPending, startHandoff] = useTransition();
  const [date, setDate] = useState(today),
    [searched, setSearched] = useState(false);
  useEffect(()=>{if(date<today)setDate(today);},[date,today]);
  const [regions, setRegions] = useState<string[]>([]),
    [surfaces, setSurfaces] = useState<string[]>([]),
    [covers, setCovers] = useState<string[]>([]),
    [amenities, setAmenities] = useState<string[]>([]),
    [extras, setExtras] = useState<string[]>([]),
    [priceRange, setPriceRange] = useState<[number, number] | null>(null),
    [sort, setSort] = useState("price");
  const [onlyDiscounted,setOnlyDiscounted]=useState(false),[onlyInstallments,setOnlyInstallments]=useState(false);
  const [detailTab,setDetailTab]=useState("booking");
  const [bookingDate, setBookingDate] = useState(today);
  const [courtId, setCourtId] = useState("");
  const [slotWindow, setSlotWindow] = useState<SlotWindow | null>(null);
  const [selected, setSelected] = useState<string | null>(null),
    [detail, setDetail] = useState<Venue | null>(null),
    [pickedSlot, setPickedSlot] = useState<Slot | null>(null),
    [stage, setStage] = useState<"detail" | "handoff" | "review" | "receipt">(
      "detail",
    );
  const [rackets, setRackets] = useState(0),
    [balls, setBalls] = useState(false),
    [assistant, setAssistant] = useState(false),
    [accepted, setAccepted] = useState(false);
  const [demoSignedIn, setDemoSignedIn] = useState(false);
  const login = useRef<HTMLDialogElement>(null);
  useEffect(()=>{let active=true;fetch("/api/visitor").then(r=>r.json()).then(v=>{if(active)setDemoSignedIn(!!v.user);}).catch(()=>{});return()=>{active=false;};},[]);
  const [dark, setDark] = useState(false),
    [message, setMessage] = useState("");
  const sport: Sport = sportId === "padel" ? "padel" : "tennis",
    active = sportId === "tennis" || sportId === "padel";
  const root = useRef<HTMLDivElement>(null),
    header = useRef<HTMLElement>(null),
    rail = useRef<HTMLDivElement>(null),
    filters = useRef<HTMLDialogElement>(null),
    details = useRef<HTMLDialogElement>(null),
    searchSection = useRef<HTMLElement>(null),
    resultsSection = useRef<HTMLElement>(null);
  useEffect(() => {
    try {
      setDark(localStorage.getItem("torob-sport-appearance") === "dark");
    } catch {}
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!header.current || !root.current) return;
    const observer = new ResizeObserver(() => {
      root.current?.style.setProperty(
        "--sport-header-height",
        `${header.current?.getBoundingClientRect().height || 0}px`,
      );
    });
    observer.observe(header.current);
    return () => observer.disconnect();
  }, []);
  useResponsiveRibbon(header, searched, sport + date);
  const candidates = useMemo(
    () =>
      venues.filter((v) =>
        matchesBookingBenefits(v,onlyDiscounted,onlyInstallments) && matchesVenue(v, sport, {
          regions,
          surfaces,
          covers,
          amenities,
          extras,
        }),
      ),
    [venues, sport, regions, surfaces, covers, amenities, extras,onlyDiscounted,onlyInstallments],
  );
  function slotsOnDay(day: string) {
    return candidates.flatMap((venue) =>
      matchingCourts(venue, sport, surfaces, covers).flatMap((c) =>
        courtSlotsFor(venue, day, sport, c.id).map(slot=>({...slot,price:offerPrice(venue,slot.price)})),
      ),
    );
  }
  function daySummary(day: string) {
    return { ...availabilitySummary(slotsOnDay(day)), ready: inventoryReady };
  }
  function resultSlots(venue: Venue) {
    return matchingCourts(venue, sport, surfaces, covers).flatMap((c) =>
      courtSlotsFor(venue, date, sport, c.id),
    ).map(slot=>({...slot,originalPrice:slot.price,price:offerPrice(venue,slot.price)}));
  }
  const allSlotWindows = candidates
    .flatMap((v) => resultSlots(v))
    .filter((s) => s.available);
  const slotStarts = Array.from(
    new Set(allSlotWindows.map((s) => minutesOf(s.time))),
  ).sort((a, b) => a - b);
  const slotEnds = Array.from(
    new Set(allSlotWindows.map((s) => minutesOf(s.time) + s.duration)),
  ).sort((a, b) => a - b);
  const slotFloor = slotStarts[0] ?? 360,
    slotCeiling = slotEnds.at(-1) ?? 1440;
  const bookingCourts = detail?.courts.filter((c) => c.sport === sport) || [];
  const bookingCourt = bookingCourts.find((c) => c.id === courtId);
  const bookingSlots =
    detail && bookingCourt
      ? courtSlotsFor(detail, bookingDate, sport, bookingCourt.id)
      : [];
  useEffect(() => {
    if (!detail) return;
    const latestVenue = inventory.venues.find((v) => v.id === detail.id);
    if (!latestVenue) return;
    if (latestVenue !== detail) setDetail(latestVenue);
    if (!pickedSlot) return;
    const latest = managedSlots(
      inventory,
      latestVenue,
      bookingDate,
      sport,
      courtId,
    ).find((s) => s.time === pickedSlot.time);
    if (
      !latest?.available ||
      latest.price !== pickedSlot.price ||
      latest.duration !== pickedSlot.duration
    ) {
      setPickedSlot(null);
      setAccepted(false);
      setStage("detail");
      setMessage("سانس انتخاب شده تغییر کرده؛ دوباره زمان و قیمت را بررسی کن.");
    }
  }, [inventory, detail, pickedSlot, bookingDate, sport, courtId]);
  const bounds = useMemo<[number, number]>(() => {
    const prices = candidates.flatMap((v) =>
      resultSlots(v)
        .filter((s) => s.available && matchesSlotWindow(s, slotWindow))
        .map((s) => s.price),
    );
    prices.push(...candidates.map(v=>externalDayQuote(v,sport,date,inventory.serverNow,slotWindow,matchingCourts(v,sport,surfaces,covers).map(c=>c.id)).price).filter(Boolean));
    return prices.length ? [Math.min(...prices), Math.max(...prices)] : [0, 0];
  }, [inventory, candidates, date, sport, slotWindow]);
  const selectedRange = clampPriceRange(priceRange, bounds);
  const minimumPrice = selectedRange[0],
    maximum = selectedRange[1];
  const priceActive =
    !!priceRange && (minimumPrice > bounds[0] || maximum < bounds[1]);
  const filtered = useMemo(
    () =>
      candidates
        .map((venue) => {
          const slots = resultSlots(venue);
          if(venue.external){const quote=externalDayQuote(venue,sport,date,inventory.serverNow,slotWindow,matchingCourts(venue,sport,surfaces,covers).map(c=>c.id)),minimum=quote.price;return {venue,originalMinimum:minimum,minimum,available:[],times:[],matchingTimes:new Set<string>(),externalMatch:(!slotWindow||quote.slots.length>0)&&(!priceActive||minimum>0&&minimum>=minimumPrice&&minimum<=maximum)};}
          return {
            venue,
            originalMinimum:Math.min(...slots.filter(s=>s.available && matchesSlotWindow(s,slotWindow) && (!priceActive || (s.price>=minimumPrice && s.price<=maximum))).map(s=>s.originalPrice)),
            ...summarizeSlots(
              slots,
              slotWindow,
              priceActive ? [minimumPrice, maximum] : null,
            ),
          };
        })
        .filter(
          (v) =>
            ("externalMatch" in v && v.externalMatch) || v.available.length ||
            (v.venue.connection === "contact" && !priceActive && !slotWindow),
        )
        .sort((a, b) =>
          sort === "rating"
            ? (externalRating(b.venue,sport)?.rating?.value??b.venue.rating) - (externalRating(a.venue,sport)?.rating?.value??a.venue.rating)
            : (a.minimum || Infinity) - (b.minimum || Infinity),
        ),
    [
      inventory,
      candidates,
      date,
      sport,
      surfaces,
      covers,
      priceActive,
      minimumPrice,
      maximum,
      sort,
      slotWindow,
    ],
  );
  function changeDate(next: string) {
    if (next === date) return;
    const free = slotsOnDay(next).filter((s) => s.available);
    const nextTimes: [number, number] = free.length
      ? [
          Math.min(...free.map((s) => minutesOf(s.time))),
          Math.max(...free.map((s) => minutesOf(s.time) + s.duration)),
        ]
      : [0, 0];
    const windowRange = adaptRangeToDay(
      slotWindow ? [slotWindow.start, slotWindow.end] : null,
      [slotFloor, slotCeiling],
      nextTimes,
    );
    const nextWindow =
      windowRange && windowRange[0] < windowRange[1]
        ? { start: windowRange[0], end: windowRange[1] }
        : null;
    const prices = free
      .filter((s) => matchesSlotWindow(s, nextWindow))
      .map((s) => s.price);
    prices.push(...candidates.map(v=>externalDayQuote(v,sport,next,inventory.serverNow,nextWindow,matchingCourts(v,sport,surfaces,covers).map(c=>c.id)).price).filter(Boolean));
    const nextBounds: [number, number] = prices.length
      ? [Math.min(...prices), Math.max(...prices)]
      : [0, 0];
    setSlotWindow(nextWindow);
    setPriceRange(adaptRangeToDay(priceRange, bounds, nextBounds));
    setDate(next);
    setSelected(null);
  }
  const pins = useMemo(
    () => filtered.map(({ venue, minimum }) => {const r=externalRating(venue,sport)?.rating;return {venue:venue.external?{...venue,rating:r?.value||0,reviews:r?.count||0}:venue,minimum};}),
    [filtered],
  );
  const filterCount =
    regions.length +
    surfaces.length +
    covers.length +
    amenities.length +
    extras.length +
    Number(priceActive) +
    Number(!!slotWindow)+Number(onlyDiscounted)+Number(onlyInstallments);
  function toggle(
    values: string[],
    setValues: (next: string[]) => void,
    value: string,
  ) {
    setValues(
      values.includes(value)
        ? values.filter((v) => v !== value)
        : [...values, value],
    );
  }
  function chips(
    options: { id: string; label: string }[],
    values: string[],
    setValues: (next: string[]) => void,
  ) {
    return <FilterChoices options={options} values={values} onChange={setValues}/>;
  }

  const selectedFilters = [
    ...(onlyDiscounted?[{type:"مزایا",label:"تخفیف دار",remove:()=>setOnlyDiscounted(false)}]:[]),
    ...(onlyInstallments?[{type:"پرداخت",label:"رزرو قسطی",remove:()=>setOnlyInstallments(false)}]:[]),
    ...(slotWindow
      ? [
          {
            type: "سانس",
            label: `${clockLabel(slotWindow.start)} تا ${clockLabel(slotWindow.end)}`,
            remove: () => setSlotWindow(null),
          },
        ]
      : []),
    ...regions.map((id) => ({
      type: "محدوده",
      label:
        (
          {
            north: "شمال",
            west: "غرب",
            center: "مرکز",
            east: "شرق",
            south: "جنوب",
          } as Record<string, string>
        )[id] + " تهران",
      remove: () => toggle(regions, setRegions, id),
    })),
    ...surfaces.map((label) => ({
      type: "نوع کف",
      label,
      remove: () => toggle(surfaces, setSurfaces, label),
    })),
    ...covers.map((id) => ({
      type: "فضای زمین",
      label: id === "indoor" ? "سرپوشیده" : "روباز",
      remove: () => toggle(covers, setCovers, id),
    })),
    ...amenities.map((label) => ({
      type: "امکانات",
      label,
      remove: () => toggle(amenities, setAmenities, label),
    })),
    ...extras.map((label) => ({
      type: "خدمات",
      label,
      remove: () => toggle(extras, setExtras, label),
    })),
    ...(priceActive
      ? [
          {
            type: "قیمت",
            label: `از ${price(minimumPrice)} تا ${price(maximum)}`,
            remove: () => setPriceRange(null),
          },
        ]
      : []),
  ];
  function servicePrice(name: string, fallback: number) {
    return detail?.siteSlug
      ? (detail.services?.find((s) => serviceAvailable(s) && s.name === name)?.price ?? 0)
      : fallback;
  }
  function hasService(name: string) {
    return (
      !detail?.siteSlug ||
      !!detail.services?.some((s) => serviceAvailable(s) && s.name === name)
    );
  }
  const total = offerSubtotal(detail || {},pickedSlot?.price || 0,[{price:servicePrice("اجاره راکت",120000),quantity:rackets},{price:servicePrice("سبد توپ",180000),quantity:Number(balls)},{price:servicePrice("توپ جمع کن",220000),quantity:Number(assistant)}]);
  const serviceAmount=(name:string,fallback:number)=>offerPrice(detail || {},servicePrice(name,fallback));
  function serviceLabel(name:string,fallback:number){const base=servicePrice(name,fallback);return <>{detail?.torobOffer && <del className="sport-service-original">{price(base)}</del>}<span>{price(offerPrice(detail || {},base))}</span></>;}

  function changeSport(id: string) {
    setSportId(id);
    setSearched(false);
    setSelected(null);
  }
  async function search() {
    if (!active || !service) {
      setMessage("اول ورزش و نوع خدمت را انتخاب کن.");
      searchSection.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }
    setSearchLoading(true);
    startSearch(() => setSearched(true));
    setSelected(null);
    setTimeout(
      () =>
        resultsSection.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      80,
    );
    await refreshInventory();
    setSearchLoading(false);
  }
  function clearFilters() {
    setSlotWindow(null);
    setOnlyDiscounted(false);setOnlyInstallments(false);
    setRegions([]);
    setSurfaces([]);
    setCovers([]);
    setAmenities([]);
    setExtras([]);
    setPriceRange(null);
  }
  function choosePin(id: string) {
    setSelected(id);
    document
      .getElementById("venue-" + id)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  async function continueCheckout() {
    if (!detail || !pickedSlot?.courtId || handoffLoading) return;
    const courtId = pickedSlot.courtId;
    setHandoffLoading(true);
    try {
      const response = await fetch("/api/inventory", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok)
        throw new Error("ارتباط با تقویم برقرار نشد؛ دوباره تلاش کن.");
      const fresh = await response.json();
      const venue = (fresh.data.venues as Venue[]).find(
        (v) => v.id === detail.id,
      );
      const slot =
        venue &&
        managedSlots(fresh.data, venue, bookingDate, sport, courtId).find(
          (s) => s.time === pickedSlot.time,
        );
      if (
        !slot?.available ||
        slot.price !== pickedSlot.price ||
        slot.duration !== pickedSlot.duration
      ) {
        await refreshInventory();
        setStage("detail");
        throw new Error(
          "وضعیت یا قیمت سانس تغییر کرده؛ جزئیات رزرو را دوباره بررسی کن.",
        );
      }
      if(venue?.siteSlug) {
        const quantities=Object.fromEntries((venue.services || []).map(service=>[service.id,service.name==="اجاره راکت" ? rackets : service.name==="سبد توپ" ? Number(balls) : service.name==="توپ جمع کن" ? Number(assistant) : 0]));
        const query=new URLSearchParams({court:courtId,date:bookingDate,time:pickedSlot.time,extras:JSON.stringify(quantities),review:"1",source:"torob",theme:dark?"dark":"light"});
        const entry=await fetch("/api/club-handoff",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({venueId:venue.id,selection:Object.fromEntries(query)}),signal:AbortSignal.timeout(12000)});
        const destination=await entry.json();if(!entry.ok)throw Error(destination.error || "انتقال انجام نشد.");
        window.location.assign(destination.url);
        return;
      }
      startHandoff(() => setStage("review"));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "ارتباط برقرار نشد؛ دوباره تلاش کن.",
      );
    } finally {
      setHandoffLoading(false);
    }
  }
  function openVenue(venue: Venue, slot?: Slot, handoff = false) {
    setDetailTab("booking");
    setDetail(venue);
    setBookingDate(date);
    const relevant = matchingCourts(venue, sport, surfaces, covers);
    const preferred = relevant.find((c) =>
      courtSlotsFor(venue, date, sport, c.id).some(
        (slot) =>
          slot.available &&
          matchesSlotWindow(slot, slotWindow) &&
          (!priceActive ||
            (offerPrice(venue,slot.price) >= minimumPrice && offerPrice(venue,slot.price) <= maximum)),
      ),
    );
    setCourtId(
      (preferred || relevant[0] || venue.courts.find((c) => c.sport === sport))
        ?.id || "",
    );
    setPickedSlot(slot || null);
    setStage("detail");
    setRackets(0);
    setBalls(false);
    setAssistant(false);
    setAccepted(false);
    details.current?.showModal();
  }
  function changeTheme() {
    const next = !dark;
    setDark(next);
    try {
      localStorage.setItem("torob-sport-appearance", next ? "dark" : "light");
    } catch {}
  }
  return (
    <div ref={root} className="sport-app" data-mode={dark ? "dark" : "light"}>
      <a className="skip-link" href="#discovery">
        رفتن به انتخاب ورزش
      </a>
      <header
        ref={header}
        className={"sport-header" + (searched ? " is-sticky" : "")}
      >
        <div className="header-inner">
          <a href="/" className="sport-brand" aria-label="صفحه اصلی ترب بیوتی">
            <img
              src={dark ? brandMono.src : brand.src}
              className={dark ? "brand-mono" : ""}
              width="44"
              height="44"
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
              className="icon-button theme-button"
              aria-label={dark ? "حالت روشن" : "حالت تاریک"}
              onClick={changeTheme}
            >
              <Icon name={dark ? "sun" : "moon"} />
            </button>
            <button
              className="account-button"
              aria-label="ورود یا ثبت نام"
              onClick={() => login.current?.showModal()}
            >
              <Icon name="user" size={19} />
              <span>{demoSignedIn ? "حساب آزمایشی" : "ورود / ثبت نام"}</span>
            </button>
          </div>
          {searched && (
            <div className="header-discovery">
              {" "}
              <div className="search-summary">
                <div className="summary-choices">
                  <button
                    className="breadcrumb-sport"
                    onClick={() => {
                      setStep(1);
                      setSearched(false);
                    }}
                  >
                    <Icon name={sport} className="breadcrumb-sport-icon" />
                    {sportLabel(sport)}
                  </button>
                  <Icon
                    name="chevron"
                    size={14}
                    className="breadcrumb-separator"
                  />
                  <button
                    onClick={() => {
                      setStep(2);
                      setSearched(false);
                    }}
                  >
                    رزرو زمین
                  </button>
                </div>
                <DateNavigation
                  value={date}
                  today={today}
                  onChange={changeDate}
                  summaryForDate={daySummary}
                />
              </div>
            </div>
          )}
        </div>
      </header>
      <div className="header-collapse-space" aria-hidden="true" />
      <main className="discovery-main" id="discovery" ref={searchSection}>
        {!inventoryReady && (
          <p className="inventory-status" role="status">
            {inventoryError
              ? "ارتباط با تقویم برقرار نیست؛ سانس ها فعلا قابل رزرو نیستند."
              : "در حال دریافت سانس ها..."}{" "}
            {inventoryError && (
              <button
                className="text-button"
                onClick={() => void refreshInventory()}
              >
                تلاش دوباره
              </button>
            )}
          </p>
        )}
        {!searched && (
          <div className="intro">
            <div>
              <h1>خدمات ورزشی</h1>
              <p>ورزشت را انتخاب کن و سانس مناسب را پیدا کن.</p>
            </div>
          </div>
        )}
        {!searched && (
          <div className="search-progress">
            <span>مرحله {number(step)} از ۳</span>
            <progress max={3} value={step} aria-label="مراحل انتخاب" />
          </div>
        )}
        {!searched && (
          <section className="selection-panel" aria-label="انتخاب ورزش و خدمت">
            {step === 1 && (
              <>
                <div className="section-heading">
                  <h2>برای چه ورزشی دنبال مجموعه می گردی؟</h2>
                  <div className="slider-controls">
                    <button
                      className="icon-button"
                      aria-label="ورزش های قبلی"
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
                      className="icon-button"
                      aria-label="ورزش های بعدی"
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
                </div>
                <div className="sports-rail" ref={rail} aria-label="ورزش ها">
                  {sports.map((item) => (
                    <button
                      key={item.id}
                      aria-pressed={sportId === item.id}
                      className={
                        "sport-option " +
                        (sportId === item.id ? "selected" : "") +
                        (!item.active ? " coming" : "")
                      }
                      disabled={!item.active}
                      onClick={() => changeSport(item.id)}
                    >
                      <span className="sport-symbol">
                        <Icon name={item.icon} size={36} />
                      </span>
                      <strong>{item.label}</strong>
                      <span className="sport-sub">
                        {item.active ? (
                          item.sub
                        ) : (
                          <span className="soon-label">به زودی</span>
                        )}
                      </span>
                      {sportId === item.id && (
                        <span className="selected-dot">
                          <Icon name="check" size={12} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <div className={"service-section " + (!active ? "locked" : "")}>
                  <div className="section-heading">
                    <h2>
                      {active
                        ? `برای ${sportLabel(sport)} دنبال چه خدمتی هستی؟`
                        : "چه خدمتی نیاز داری؟"}
                    </h2>
                    {sportId && !active && (
                      <span className="subtle">
                        خدمات این ورزش به زودی در دسترس قرار می گیرند.
                      </span>
                    )}
                  </div>
                  <div className="service-options">
                    <button
                      disabled={!active}
                      className={
                        "service-option " + (service ? "selected" : "")
                      }
                      aria-pressed={service}
                      onClick={() => setService(true)}
                    >
                      <span className="service-radio" />
                      <span>
                        <strong>رزرو زمین</strong>
                        <small>سانس خالی را ببین و رزرو کن</small>
                      </span>
                    </button>
                    <button disabled className="service-option unavailable">
                      <span className="service-radio" />
                      <span>
                        <strong>کلاس گروهی</strong>
                        <small>آموزش و تمرین در کنار هم</small>
                      </span>
                      <span className="soon-label">به زودی</span>
                    </button>
                    <button disabled className="service-option unavailable">
                      <span className="service-radio" />
                      <span>
                        <strong>کلاس خصوصی با مربی</strong>
                        <small>آموزش متناسب با سطح شما</small>
                      </span>
                      <span className="soon-label">به زودی</span>
                    </button>
                  </div>
                  {!sportId && (
                    <p className="selection-help">
                      اول ورزش مورد علاقه ات را از ردیف بالا انتخاب کن.
                    </p>
                  )}
                </div>
              </>
            )}
            {step === 3 && (
              <div className="schedule-section">
                <div className="section-heading">
                  <h2>برای چه روزی می خواهی زمین رزرو کنی؟</h2>
                </div>
                <div className="schedule-fields">
                  <div className="date-field">
                    <DatePicker
                      value={date}
                      today={today}
                      onChange={changeDate}
                      summaryForDate={daySummary}
                    />
                  </div>
                </div>
              </div>
            )}
            <div className="wizard-actions">
              {step > 1 && (
                <button
                  className="secondary-button"
                  onClick={() => setStep(step - 1)}
                >
                  مرحله قبل
                </button>
              )}
              {step < 3 ? (
                <button
                  className="primary-button"
                  disabled={step === 1 ? !active : !service}
                  onClick={() => setStep(step + 1)}
                >
                  ادامه
                </button>
              ) : (
                <button
                  className="find-button"
                  disabled={searchLoading || searchPending}
                  onClick={search}
                >
                  <Icon name="search" size={20} />
                  نمایش مجموعه ها
                </button>
              )}
            </div>
          </section>
        )}
        {searchPending && !searched && (
          <BrandLoader label="در حال آماده کردن نتایج" />
        )}
        {searched && (
          <section
            className={
              "results-section" +
              (selectedFilters.length ? " has-active-filters" : "")
            }
            ref={resultsSection}
            aria-label="نتایج جستجو"
          >
            <>
              <div className="results-title">
                <div>
                  <p className="eyebrow">نتیجه جستجوی شما</p>
                  <h2>
                    زمین های {sportLabel(sport)} در تهران{" "}
                    <span>{number(filtered.length)} مجموعه</span>
                  </h2>
                </div>
              </div>
              <div
                className={
                  "sticky-discovery" +
                  (selectedFilters.length ? " has-selected-filters" : "")
                }
              >
                <div className="results-toolbar">
                  <button
                    className={
                      "filter-button " + (filterCount ? "has-filters" : "")
                    }
                    onClick={() => filters.current?.showModal()}
                  >
                    <Icon name="filter" size={18} />
                    فیلترها{filterCount > 0 && <b>{number(filterCount)}</b>}
                  </button>
                  {selectedFilters.length > 0 && (
                    <div className="active-filters-shell">
                      <div
                        className="active-filters"
                        aria-label="فیلترهای انتخاب شده"
                      >
                        {selectedFilters.map((item) => (
                          <button
                            key={item.type + item.label}
                            className="selected-filter"
                            aria-label={`حذف فیلتر ${item.type}: ${item.label}`}
                            onClick={item.remove}
                          >
                            <span>{item.type}:</span>
                            <strong>{item.label}</strong>
                            <Icon name="close" size={13} />
                          </button>
                        ))}
                        <button className="text-button" onClick={clearFilters}>
                          حذف همه
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {searchLoading ? (
                <div className="map-loading skeleton-block" role="status">
                  <span className="sr-only">
                    در حال دریافت موقعیت باشگاه ها
                  </span>
                </div>
              ) : (
                <VenueMap
                  pins={pins}
                  selected={selected}
                  onSelect={choosePin}
                  onNotify={setMessage}
                />
              )}
              <div className="list-heading">
                <h3>لیست باشگاه‌های ورزشی</h3>
                <label className="sort-field">
                  <Icon name="sort" size={18} />
                  <span>مرتب سازی:</span>
                  <select
                    aria-label="مرتب سازی مجموعه ها"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="price">کمترین قیمت</option>
                    <option value="rating">بیشترین امتیاز</option>
                  </select>
                </label>
              </div>
              {searchLoading || (!inventoryReady && !inventoryError) ? (
                <ResultsSkeleton />
              ) : filtered.length === 0 ? (
                <div className="empty-results">
                  <Icon name="search" size={36} />
                  <h3>با این انتخاب ها، مجموعه ای پیدا نشد</h3>
                  <p>روز، محدوده یا فیلترها را تغییر بده.</p>
                  <button className="secondary-button" onClick={clearFilters}>
                    پاک کردن فیلترها و جستجو
                  </button>
                </div>
              ) : (
                <div className="venue-list">
                  {filtered.map(
                    ({ venue, available, times, matchingTimes, minimum,originalMinimum }) => {
                      const courts = matchingCourts(
                        venue,
                        sport,
                        surfaces,
                        covers,
                      );
                      const sourceRating=externalRating(venue,sport);
                      const sourceTimes=[...new Set(observedSlots(venue,sport,date,inventory.serverNow).map(s=>s.time))];
                      const attributes = [
                        ...new Set(
                          courts.flatMap((c) => [
                            c.surface,
                            c.coverageKnown===false?"":c.indoor ? "سرپوشیده" : "روباز",
                          ]),
                        ),
                      ].filter(Boolean);
                      return (
                        <article
                          id={"venue-" + venue.id}
                          className={
                            "venue-card " +
                            (selected === venue.id ? "highlighted" : "")
                          }
                          key={venue.id}
                        >
                          {venue.torobOffer && <DiscountRibbon percent={venue.torobOffer.percent}/>}
                          <div className="venue-card-head">
                            <button
                              className="venue-picture"
                              aria-label={"مشاهده " + venue.name}
                              disabled={
                                !inventoryReady && venue.connection === "mixin"
                              }
                              onClick={() =>
                                openVenue(
                                  venue,
                                  undefined,
                                  venue.connection === "external",
                                )
                              }
                            >
                              <CourtPhoto src={courts.flatMap(c=>c.photos || [])[0]} color={venue.color} sport={sport} />
                            </button>
                            <div className="card-heading">
                              <button
                                className="venue-name"
                                onClick={() => openVenue(venue)}
                              >
                                <h3>{venue.name}</h3>
                              </button>
                              <p>
                                <Icon name="pin" size={15} />
                                {venue.district}
                              </p>
                              <div className="sport-card-signals">{venue.external&&sourceRating?.rating?<span className="rating"><Icon name="star" size={15}/><b>{number(sourceRating.rating.value)}</b>{sourceRating.rating.count!==null&&<small>({number(sourceRating.rating.count)} نظر)</small>}<small>در {sourceNames[sourceRating.source]}</small></span>:<RatingSummary rating={venue.external?0:venue.rating} count={venue.external?0:venue.reviews} sample={!venue.external&&venue.connection!=="mixin"}/>}</div>
                            </div>
                          </div>
                          {venue.amenities.length>0&&<FitItems
                            className="card-amenities amenity-tags"
                            label="امکانات مجموعه"
                            items={venue.amenities.map((item) => ({
                              id: item,
                              content: (
                                <>
                                  <Icon name="check" size={12} />
                                  {item}
                                </>
                              ),
                            }))}
                            more={(count) => `و ${number(count)} امکان دیگر`}
                          />}
                          {attributes.length>0&&<FitItems
                            className="venue-attributes"
                            itemClassName="court-attribute-tag"
                            label="نوع زمین"
                            items={attributes.map((label) => ({
                              id: label,
                              content: label,
                            }))}
                            more={(count) => `و ${number(count)} ویژگی دیگر`}
                          />}
                          <div className="card-slots">
                            <span className="slot-caption">{venue.external?"سانس‌های گزارش‌شده":"سانس های موجود"}</span>
                            {venue.external ? (sourceTimes.length?<FitItems className="slot-chips" itemClassName="slot-text" items={sourceTimes.map(time=>({id:time,content:<span>{clockLabel(minutesOf(time))}</span>}))} more={count=>`+ ${number(count)} سانس دیگر`}/>:<span className="contact-availability">بررسی سانس در سایت رزرو</span>) : venue.connection === "contact" ? (
                              <span className="contact-copy">
                                نیازمند تماس با مجموعه
                              </span>
                            ) : (
                              <FitItems
                                className="slot-chips"
                                itemClassName="slot-text"
                                items={times.map((slot) => ({
                                  id: slot.time,
                                  content: (
                                    <span
                                      className={
                                        (slotWindow || priceActive) &&
                                        matchingTimes.has(slot.time)
                                          ? "matching-slot-time"
                                          : undefined
                                      }
                                      title={
                                        (slotWindow || priceActive) &&
                                        matchingTimes.has(slot.time)
                                          ? "مطابق فیلتر"
                                          : undefined
                                      }
                                    >
                                      {clockLabel(minutesOf(slot.time))}
                                    </span>
                                  ),
                                }))}
                                more={(count) => `+ ${number(count)} سانس دیگر`}
                              />
                            )}
                          </div>
                          <div className="card-booking-footer">
                            <span className="card-start-price">
                              {minimum ? (
                                <>
                                  {venue.torobOffer && Number.isFinite(originalMinimum) && <del>{price(originalMinimum)}</del>}
                                  {venue.external&&!externalDayQuote(venue,sport,date,inventory.serverNow).exact?"قیمت شروع از ":"از "}<strong>{number(minimum)}</strong> تومان
                                  {(slotWindow || priceActive) && (
                                    <small className="filtered-price-note">
                                      مطابق فیلتر
                                    </small>
                                  )}
                                </>
                              ) : (
                                <strong>{venue.external?"قیمت در سایت رزرو":"تماس بگیرید"}</strong>
                              )}
                            </span>
                            <div className="card-booking-actions">{installmentAvailable(venue) && <InstallmentBadge/>}<button
                              className={
                                venue.connection === "mixin"
                                  ? "book-button"
                                  : "route-button"
                              }
                              disabled={
                                !inventoryReady && venue.connection === "mixin"
                              }
                              onClick={() =>
                                openVenue(
                                  venue,
                                  undefined,
                                  venue.connection === "external",
                                )
                              }
                            >
                              {venue.connection === "mixin"
                                ? "رزرو سریع"
                                : venue.connection === "external"
                                  ? venue.external?"بررسی و رزرو":"رزرو در سایت باشگاه"
                                  : "مشاهده اطلاعات تماس"}
                              <Icon
                                name={
                                  venue.connection === "contact"
                                    ? "phone"
                                    : venue.connection === "external"
                                      ? "external"
                                      : "chevron"
                                }
                                size={15}
                                style={
                                  venue.connection === "mixin"
                                    ? { transform: "rotate(180deg)" }
                                    : undefined
                                }
                              />
                            </button></div>
                          </div>
                        </article>
                      );
                    },
                  )}
                </div>
              )}
              <EquipmentCarousel sport={sport} />
            </>
          </section>
        )}
        <SportFooter mixinBase={mixinBase} onSport={id=>{changeSport(id);setStep(2);window.scrollTo({top:0,behavior:"smooth"});}}/>
      </main>
      <dialog
        className="sport-dialog filter-dialog"
        ref={filters}
        onClick={(e) => {
          if (e.target === filters.current) filters.current.close();
        }}
      >
        <div className="dialog-title">
          <h2>فیلتر مجموعه ها</h2>
          <button
            className="icon-button"
            aria-label="بستن فیلترها"
            onClick={() => filters.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="filter-content">
          <h3>سانس های موجود</h3>
          {slotStarts.length === 0 ? (
            <p className="subtle">برای این انتخاب ها، سانس مشخصی نداریم.</p>
          ) : (
            <PriceRange
              bounds={[slotFloor, slotCeiling]}
              value={
                slotWindow
                  ? [slotWindow.start, slotWindow.end]
                  : [slotFloor, slotCeiling]
              }
              format={clockLabel}
              fromLabel="از ساعت"
              stops={Array.from(new Set([...slotStarts, ...slotEnds])).sort(
                (a, b) => a - b,
              )}
              minimumSteps={1}
              labels={["از ساعت", "تا ساعت"]}
              onChange={([start, end]) =>
                setSlotWindow(
                  start === slotFloor && end === slotCeiling
                    ? null
                    : { start, end },
                )
              }
            />
          )}
          <h3>قیمت سانس</h3>
          {bounds[1] ? (
            <PriceRange
              bounds={bounds}
              value={selectedRange}
              onChange={setPriceRange}
            />
          ) : (
            <p className="subtle">برای این انتخاب ها قیمت مشخصی نداریم.</p>
          )}
          <h3>محدوده جغرافیایی</h3>
          {chips(
            [
              { id: "north", label: "شمال" },
              { id: "west", label: "غرب" },
              { id: "center", label: "مرکز" },
              { id: "east", label: "شرق" },
              { id: "south", label: "جنوب" },
            ],
            regions,
            setRegions,
          )}
          <h3>نوع کف زمین</h3>
          {chips(
            ["خاک رس", "هاردکورت", "چمن مصنوعی"].map((label) => ({ id: label, label })),
            surfaces,
            setSurfaces,
          )}
          <h3>فضای زمین</h3>
          {chips(
            [
              { id: "indoor", label: "سرپوشیده" },
              { id: "outdoor", label: "روباز" },
            ],
            covers,
            setCovers,
          )}
          <h3>امکانات مجموعه</h3>
          {chips(
            ["پارکینگ", "رختکن", "دوش", "کافی شاپ", "نور شب"].map((label) => ({
              id: label,
              label,
            })),
            amenities,
            setAmenities,
          )}
          <h3>مزایای رزرو</h3><BookingBenefits discounted={onlyDiscounted} installments={onlyInstallments} onDiscounted={setOnlyDiscounted} onInstallments={setOnlyInstallments}/>
          <h3>سایر خدمات</h3>
          {chips(
            ["اجاره راکت", "سبد توپ", "توپ جمع کن"].map((label) => ({
              id: label,
              label,
            })),
            extras,
            setExtras,
          )}
        </div>
        <div className="dialog-actions">
          <button className="text-button" onClick={clearFilters}>
            پاک کردن فیلترها
          </button>
          <button
            className="primary-button"
            onClick={() => filters.current?.close()}
          >
            نمایش {number(filtered.length)} مجموعه
          </button>
        </div>
      </dialog>
      <dialog
        className={
          "sport-dialog venue-dialog" +
          (stage === "handoff" ? " is-handoff" : "")
        }
        ref={details}
        onClick={(e) => {
          if (e.target === details.current) details.current.close();
        }}
      >
        <div className="dialog-title">
          <div>
            <span className="eyebrow">
              {stage === "receipt"
                ? "رسید آزمایشی"
                : stage === "handoff"
                  ? detail?.external?"انتقال به سایت رزرو":"انتقال به سایت باشگاه"
                  : stage === "review"
                    ? "پیش نمایش سبد خرید باشگاه"
                    : "نام باشگاه"}
            </span>
            <h2>{detail?.name}</h2>
          </div>
          <button
            className="icon-button"
            aria-label="بستن جزئیات مجموعه"
            onClick={() => details.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        {detail?.connection==="mixin" && stage==="detail" && <div className="sport-detail-tabs mx-account-tabs" role="tablist" aria-label="جزئیات باشگاه"><button role="tab" aria-selected={detailTab==="booking"} onClick={()=>setDetailTab("booking")}>رزرو سریع</button><button role="tab" aria-selected={detailTab==="reviews"} onClick={()=>setDetailTab("reviews")}>نظرات کاربران</button></div>}
        {detail && (
          <div className="venue-dialog-content">
            {stage==="detail" && detail.connection==="mixin" && detailTab==="reviews" ? <ClubReviews venueId={detail.id}/> : stage === "detail" && detail.external ? <ExternalPreview key={detail.id+sport} venue={detail} sport={sport} date={bookingDate} today={today} onDate={setBookingDate} now={inventory.serverNow || Date.now()}/> : stage === "detail" ? (
              <>
                <CourtGallery
                  photos={bookingCourt?.photos || bookingCourts.flatMap(c=>c.photos || [])}
                  key={detail.id + (bookingCourt?.id || sport)}
                  color={
                    bookingCourt
                      ? bookingCourt.surface === "خاک رس"
                        ? "clay"
                        : "blue"
                      : detail.color
                  }
                  sport={sport}
                  name={
                    detail.connection === "mixin"
                      ? bookingCourt?.name
                      : undefined
                  }
                />
                <div className="detail-meta">
                  <span>
                    <Icon name="pin" size={16} />
                    {detail.district}
                  </span>
                  {installmentAvailable(detail) && <InstallmentBadge/>}
                </div>
                <div className="detail-amenities">
                  <h3>امکانات مجموعه:</h3>
                  <div className="amenity-tags">
                    {detail.amenities.map((item) => (
                      <span key={item}>
                        <Icon name="check" size={14} />
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                {detail.connection === "mixin" && (
                  <section className="court-selection">
                    <h3>انتخاب زمین</h3>
                    <div className="court-options">
                      {bookingCourts.map((c) => (
                        <button
                          key={c.id}
                          className={
                            c.id === courtId
                              ? "court-choice selected"
                              : "court-choice"
                          }
                          aria-pressed={c.id === courtId}
                          onClick={() => {
                            setCourtId(c.id);
                            setPickedSlot(null);
                            setAccepted(false);
                          }}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                    <div className="court-facts">
                      {bookingCourt &&
                        [
                          bookingCourt.surface,
                          bookingCourt.indoor ? "سرپوشیده" : "روباز",
                        ].map((label) => <span key={label}>{label}</span>)}
                    </div>
                  </section>
                )}
                <div className="detail-date">
                  <DateNavigation
                    value={bookingDate}
                    today={today}
                    summaryForDate={(day) => ({
                      ...availabilitySummary(
                        detail && bookingCourt
                          ? courtSlotsFor(detail, day, sport, bookingCourt.id).map(slot=>({...slot,price:offerPrice(detail,slot.price)}))
                          : [],
                      ),
                      ready: inventoryReady,
                    })}
                    onChange={(value) => {
                      setBookingDate(value);
                      setPickedSlot(null);
                      setAccepted(false);
                    }}
                  />
                </div>
                {detail.connection === "contact" ? (
                  <div className="route-explanation">
                    <h3>هماهنگی مستقیم با مجموعه</h3>
                    <p>
                      زمان خالی و قیمت این مجموعه نیاز به هماهنگی تلفنی دارند.
                    </p>
                    <p className="preview-boundary">
                      در این پیش نمایش، شماره واقعی و تماس فعال وجود ندارد.
                    </p>
                  </div>
                ) : detail.connection === "external" ? (
                  <div className="route-explanation">
                    <h3>رزرو در سایت باشگاه</h3>
                    <p>
                      سانس ها و قیمت نمونه اند. قیمت و موجودی نهایی را در سایت
                      مجموعه بررسی کن.
                    </p>
                    <p className="preview-boundary">
                      در این پیش نمایش، سایت واقعی به این مجموعه ساختگی متصل
                      نیست.
                    </p>
                    <button
                      className="primary-button"
                      onClick={() => setStage("handoff")}
                    >
                      رزرو در سایت باشگاه <Icon name="external" size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <TimeSlotGrid slots={bookingSlots.map(slot=>({id:slot.time,time:slot.time,price:offerPrice(detail || {},slot.price),originalPrice:detail.torobOffer?slot.price:undefined,available:slot.available,stateLabel:slot.expired?"زمان گذشته":slot.state==="closed"?"بسته":"رزرو شده"}))} selected={pickedSlot?.time||null} onSelect={time=>setPickedSlot(bookingSlots.find(slot=>slot.time===time)||null)}/>

                    {detail.connection === "mixin" ? (
                      <>
                        {["اجاره راکت", "سبد توپ", "توپ جمع کن"].some(
                          hasService,
                        ) && (
                          <>
                            <div className="addons-heading">
                              <h3>تجهیزات و خدمات</h3>
                              <span className="optional-tag">اختیاری</span>
                            </div>
                            <div className="addons">
                              {hasService("اجاره راکت") && (
                                <div className="addon-row">
                                  <div>
                                    <strong>اجاره راکت</strong>
                                    <small>
                                      هر عدد{" "}
                                      {serviceLabel("اجاره راکت",120000)}
                                    </small>
                                  </div>
                                  <div className="quantity-picker">
                                    {rackets === 0 ? (
                                      <button
                                        className="quantity-add"
                                        aria-label="افزودن راکت"
                                        onClick={() => setRackets(1)}
                                      >
                                        <Icon name="plus" size={18} />
                                        افزودن
                                      </button>
                                    ) : (
                                      <>
                                        <button
                                          className="icon-button"
                                          aria-label="افزودن راکت"
                                          disabled={rackets >= Math.min(4, detail?.services?.find(s=>s.name==="اجاره راکت")?.capacity ?? 4)}
                                          onClick={() =>
                                            setRackets(rackets + 1)
                                          }
                                        >
                                          <Icon name="plus" size={18} />
                                        </button>
                                        <span aria-live="polite">
                                          {number(rackets)}
                                        </span>
                                        <button
                                          className="icon-button"
                                          aria-label={
                                            rackets === 1
                                              ? "حذف راکت"
                                              : "کم کردن راکت"
                                          }
                                          onClick={() =>
                                            setRackets(rackets - 1)
                                          }
                                        >
                                          <Icon
                                            name={
                                              rackets === 1 ? "trash" : "minus"
                                            }
                                            size={18}
                                          />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              )}
                              {hasService("سبد توپ") && (
                                <label className="check-field">
                                  <input
                                    type="checkbox"
                                    checked={balls}
                                    onChange={(e) => setBalls(e.target.checked)}
                                  />
                                  <span>
                                    <strong>سبد توپ</strong>
                                    <small>
                                      {serviceLabel("سبد توپ",180000)}
                                    </small>
                                  </span>
                                </label>
                              )}
                              {hasService("توپ جمع کن") && (
                                <label className="check-field">
                                  <input
                                    type="checkbox"
                                    checked={assistant}
                                    onChange={(e) =>
                                      setAssistant(e.target.checked)
                                    }
                                  />
                                  <span>
                                    <strong>توپ جمع کن</strong>
                                    <small>
                                      {serviceLabel("توپ جمع کن",220000)}
                                    </small>
                                  </span>
                                </label>
                              )}
                            </div>
                          </>
                        )}
                      </>
                    ) : (
                      <div className="route-explanation">
                        <h3>ادامه رزرو در سایت باشگاه</h3>
                        <p>
                          رزرو و پرداخت این مجموعه در سایت خودش انجام می شود. در
                          این پیش نمایش، ارجاع واقعی فعال نیست.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </>
            ) : stage === "handoff" ? (
              <div className="booking-handoff">
                <div className="handoff-route" aria-hidden="true">
                  <img
                    src={dark ? brandMono.src : brand.src}
                    width="48"
                    height="48"
                    alt=""
                  />
                  <Icon
                    name="chevron"
                    size={22}
                    style={{ transform: "rotate(180deg)" }}
                  />
                  <span>
                    <Icon name="external" size={26} />
                  </span>
                </div>
                {(handoffPending || handoffLoading) && (
                  <BrandLoader label="در حال آماده کردن سبد خرید" />
                )}
                <h3>{detail.external?"انتخاب سایت رزرو":<>ادامه رزرو در سایت {detail.name}</>}</h3>
                <p>{detail.external?"پرداخت و پیگیری رزرو در سایت انتخابی انجام می شود.":"پرداخت و پیگیری رزرو در سایت باشگاه انجام می شود."}</p>
                {detail.connection === "mixin" ? (
                  <>
                    <div className="handoff-summary">
                      <strong>{pickedSlot?.courtName}</strong>
                      <span>
                        {dateLabel(bookingDate)} - ساعت{" "}
                        {pickedSlot?.time.replace(
                          /\d/g,
                          (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)],
                        )}
                      </span>
                      <strong>{price(total)}</strong>
                    </div>
                    <p className="subtle">
                      این مسیر آزمایشی است؛ در ادامه پیش نمایش سبد خرید باشگاه
                      را می بینی.
                    </p>
                    <button
                      className="primary-button"
                      disabled={handoffPending || handoffLoading}
                      onClick={continueCheckout}
                    >
                      ادامه به سبد خرید <Icon name="external" size={16} />
                    </button>
                  </>
                ) : detail.external ? <ExternalOffers venue={detail} sport={sport} now={inventory.serverNow || Date.now()}/> : (
                  <p className="preview-boundary">
                    سایت این باشگاه نمونه هنوز متصل نیست. در نسخه متصل، از اینجا
                    وارد سایت باشگاه می شوی و موجودی و قیمت نهایی را آنجا بررسی
                    می کنی.
                  </p>
                )}
                <button
                  className="text-button"
                  onClick={() => setStage("detail")}
                >
                  بازگشت به جزئیات رزرو
                </button>
              </div>
            ) : stage === "review" ? (
              <>
                <div className="reservation-summary">
                  <Icon name={sport} size={36} />
                  <h3>
                    {sportLabel(sport)} - {dateLabel(bookingDate)}
                    {pickedSlot?.courtName && (
                      <small className="summary-court-name">
                        {pickedSlot.courtName}
                      </small>
                    )}
                  </h3>
                  <p>
                    ساعت{" "}
                    {pickedSlot?.time.replace(
                      /\d/g,
                      (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)],
                    )}{" "}
                    - {number(pickedSlot?.duration || 60)} دقیقه
                  </p>
                </div>
                <div className="receipt-lines">
                  <span>
                    زمین<strong>{price(offerPrice(detail || {},pickedSlot?.price || 0))}</strong>
                  </span>
                  {rackets > 0 && (
                    <span>
                      {number(rackets)} راکت
                      <strong>
                        {price(rackets * serviceAmount("اجاره راکت", 120000))}
                      </strong>
                    </span>
                  )}
                  {balls && (
                    <span>
                      سبد توپ
                      <strong>{serviceLabel("سبد توپ",180000)}</strong>
                    </span>
                  )}
                  {assistant && (
                    <span>
                      توپ جمع کن
                      <strong>
                        {price(serviceAmount("توپ جمع کن", 220000))}
                      </strong>
                    </span>
                  )}
                  <span className="total-line">
                    مبلغ کل<strong>{price(total)}</strong>
                  </span>
                </div>
                <div className="terms-note">
                  <strong>پیگیری رزرو با مجموعه است</strong>
                  <p>
                    در نسخه واقعی، این خلاصه در سایت مجموعه نمایش داده می شود.
                    اتصال به سایت میکسین و پرداخت در این نمونه فعال نیست.
                  </p>
                </div>
                <label className="check-field">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  متوجه ام که این رزرو فقط نمونه طراحی است.
                </label>
                <div className="dialog-actions">
                  <button
                    className="text-button"
                    onClick={() => setStage("detail")}
                  >
                    تغییر انتخاب
                  </button>
                  <button
                    className="primary-button"
                    disabled={!accepted || !inventoryReady}
                    onClick={() => setStage("receipt")}
                  >
                    ثبت رزرو آزمایشی
                  </button>
                </div>
              </>
            ) : (
              <div className="receipt-success">
                <span className="success-ring">
                  <Icon name="check" size={32} />
                </span>
                <h3>مسیر رزرو را تا آخر مرور کردی</h3>
                <p>این رسید نمایشی است؛ سانسی رزرو و وجهی پرداخت نشده است.</p>
                <div className="reservation-summary">
                  <strong>{detail.name}</strong>
                  <p>
                    {pickedSlot?.courtName} - {dateLabel(bookingDate)} - ساعت{" "}
                    {pickedSlot?.time.replace(
                      /\d/g,
                      (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)],
                    )}
                  </p>
                  <strong>{price(total)}</strong>
                </div>
                <button
                  className="primary-button"
                  onClick={() => details.current?.close()}
                >
                  بازگشت به مجموعه ها
                </button>
              </div>
            )}
          </div>
        )}
        {detail?.external && stage === "detail" && <div className="dialog-actions booking-footer external-booking-footer"><button className="primary-button" onClick={()=>setStage("handoff")}>ادامه رزرو در سایت <Icon name="external" size={16}/></button></div>}
        {detail?.connection === "mixin" && stage === "detail" && detailTab==="booking" && (
          <div className="dialog-actions booking-footer">
            <span>
              مبلغ کل
              <strong>
                {pickedSlot ? price(total) : "ابتدا سانس را انتخاب کن"}
              </strong>
            </span>
            <button
              disabled={!pickedSlot || !inventoryReady}
              className="primary-button"
              onClick={() => {
                if (!demoSignedIn) login.current?.showModal();
                else setStage("handoff");
              }}
            >
              نهایی کردن رزرو
              <Icon name="check" size={18} />
            </button>
          </div>
        )}
      </dialog>
      <dialog
        ref={login}
        className="sport-dialog login-dialog"
        aria-labelledby="login-title"
      >
        <div className="dialog-title">
          <h2 id="login-title">ورود / ثبت نام</h2>
          <button
            className="icon-button"
            aria-label="بستن ورود"
            onClick={() => login.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="login-preview-content">
          <p>برای ادامه رزرو وارد حسابت شو.</p>
          <p className="subtle">
            این ورود آزمایشی است؛ به حساب ترب وصل نمی شود و شماره تلفن یا کد
            ورود نمی خواهد.
          </p>
          <button
            className="primary-button"
            onClick={() => {
              void fetch("/api/visitor",{method:"POST"}).then(async response=>{
                const result=await response.json();
                if(!response.ok)throw Error(result.error);
                setDemoSignedIn(true);login.current?.close();setMessage("ورود آزمایشی انجام شد؛ انتخاب های رزرو حفظ شده اند.");
              }).catch(()=>setMessage("ورود انجام نشد؛ دوباره تلاش کن."));

            }}
          >
            ادامه با حساب آزمایشی
          </button>
        </div>
      </dialog>
      {message && (
        <div className="sport-toast" role="status">
          {message}
          <button aria-label="بستن پیام" onClick={() => setMessage("")}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
