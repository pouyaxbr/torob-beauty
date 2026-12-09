"use client";
import ReferralReviews from "./referral-reviews";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Icon from "../discovery/icon";
import CategoryIcon from "./category-icon";
import {nailExtraRequests,nailOptionsFor} from "../../lib/beauty/nail-extras";
import BookingExtras from "../mixin/booking-extras";
import BookingSelection from "../mixin/booking-selection";
import FitItems from "../discovery/fit-items";
import PriceRange from "../discovery/price-range";
import DateNavigation from "../discovery/date-navigation";
import FilterChoices, { BookingBenefits } from "../discovery/filter-choices";
import { BeautyAppointmentGrid, BeautyServicePicker } from "./booking-options";
import SalonReviews from "../mixin/salon-reviews";
import {BrandLoader} from "../discovery/loading";
import RelatedProducts from "../discovery/related-products";
import type {Visitor} from "../mixin/visitor-login";
import type {DemoInventory} from "../../lib/booking/demo-inventory";
import {liveBeautyVenues} from "../../lib/beauty/live";
import brand from "../../assets/brand/torob-beauty.svg";
import mono from "../../assets/brand/torob-beauty-mono.svg";
import ReviewFeed, { RatingSummary } from "../mixin/review-feed";
import { DiscountRibbon, InstallmentBadge } from "../discovery/promotions";
import { number, price, shiftDate, dateLabel } from "../../lib/booking/catalog";
import { matchesRegions, regionOptions } from "../../lib/booking/location";
import { clockLabel } from "../../lib/booking/filters";
import {
  categories,
  audiences,
  publicServicesFor,
  instagramProfileUrl,
  type BeautySelection,
} from "../../lib/beauty/catalog";
import {
  candidates,
  demoSlots,
  pricedBeautySlots,
  referralDayKnown,
  allDemoSlots,
  daySummary,
  venueServices,
  venueProviders,
  providerLabel,
  beautyAmenities,
  type BeautyVenue,
  type BeautySlot,
} from "../../lib/beauty/demo";
const VenueMap = dynamic(() => import("../discovery/venue-map"), {
  ssr: false,
  loading: () => (
    <div
      className="map-loading skeleton-block"
      role="status"
      aria-label="در حال آماده کردن نقشه"
    />
  ),
});
export default function BeautyResults({
  selection,
  venues,
  onRefresh,
  user,
  onLogin,
  dark,
  onSelection,
  today,
  onNotify,
}: {
  selection: BeautySelection;
  venues:BeautyVenue[];
  onRefresh:()=>Promise<DemoInventory|null>;
  user:Visitor|null;
  onLogin:()=>void;
  dark:boolean;
  onSelection: (v: BeautySelection) => void;
  today: string;
  onNotify: (v: string) => void;
}) {
  const serviceOptions = publicServicesFor(selection.audience, selection.category),
    allServiceIds = serviceOptions.map((s) => s.id);
  const [serviceIds, setServiceIds] = useState<string[]>(() =>
    selection.serviceId ? [selection.serviceId] : allServiceIds,
  );
  const [region, setRegion] = useState<string[]>([]),
    [amenities, setAmenities] = useState<string[]>([]),
    [range, setRange] = useState<[number, number] | null>(null),
    [time, setTime] = useState<[number, number] | null>(null),
    [discount, setDiscount] = useState(false),
    [installments, setInstallments] = useState(false),
    [sort, setSort] = useState("price"),
    [selected, setSelected] = useState<string | null>(null);
  const [mapOpen,setMapOpen]=useState(false);
  const [handoffLoading,setHandoffLoading]=useState(false),[handoffError,setHandoffError]=useState("");
  const [detailItem, setDetail] = useState<BeautyVenue | null>(null),
    [detailService, setDetailService] = useState<string | null>(null),
    [detailDate, setDetailDate] = useState(selection.date),
    [picked, setPicked] = useState<BeautySlot | null>(null),
    [provider, setProvider] = useState<string | null>(null),
    [tab, setTab] = useState("booking"),
    [review, setReview] = useState(false);
  const [nailQuantities,setNailQuantities]=useState<Record<string,number>>({});
  const [bookingCart,setBookingCart]=useState<(BeautySlot & {date:string})[]>([]);
  const chosenSlots=[...bookingCart,...(picked&&!bookingCart.some(s=>s.resourceId===picked.resourceId&&s.date===detailDate&&s.time===picked.time)?[{...picked,date:detailDate}]:[])];
  const selectionKey=(s:BeautySlot & {date:string})=>s.resourceId+"/"+s.date+"/"+s.time;
  const detail=detailItem ? venues.find(v=>v.id===detailItem.id) || detailItem : null;
  const filters = useRef<HTMLDialogElement>(null),
    details = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (detailDate < today) {
      setDetailDate(today);
      setPicked(null);
    }
  }, [detailDate, today]);
  useEffect(() => {
    setRange(null);
    setTime(null);
  }, [selection.date]);
  useEffect(() => {
    if (!detail || !details.current) return;
    const dialog = details.current,
      overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [detail?.id]);
  const category = categories.find((c) => c.id === selection.category)!;
  const rows = candidates(selection,venues).map((v) => ({
    venue: v,
    slots: demoSlots(v, { ...selection, serviceId: null }).filter((s) =>
      serviceIds.includes(s.serviceId),
    ),
  })).filter(row => row.slots.length > 0 || !referralDayKnown(row.venue, selection.date, serviceIds));
  const advertisedPrices = (row: typeof rows[number]) => row.venue.connection === "external" && !row.slots.length
    ? venueServices(row.venue, selection).filter(service => serviceIds.includes(service.id) && service.price > 0).map(service => service.price)
    : [];
  const allPrices = rows.flatMap(row => [...pricedBeautySlots(row.slots), ...advertisedPrices(row)]);
  const bounds: [number, number] = allPrices.length
    ? [Math.min(...allPrices), Math.max(...allPrices)]
    : [0, 0];
  const minute = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const allStops = Array.from(
    new Set(
      rows.flatMap((r) =>
        r.slots.flatMap((s) => [minute(s.time), minute(s.end)]),
      ),
    ),
  ).sort((a, b) => a - b);
  const matching = (s: BeautySlot) =>
    (!range || (!s.priceUnavailable && s.price >= range[0] && s.price <= range[1])) &&
    (!time || (minute(s.time) >= time[0] && minute(s.end) <= time[1]));
  const filtered = rows
    .map((row) => {
      const matchingSlots = row.slots.filter(matching);
      const basePrices = time ? [] : advertisedPrices(row).filter(value => !range || (value >= range[0] && value <= range[1]));
      return {
        ...row,
        hasMatchingSlot: matchingSlots.length > 0,
        minimum: Math.min(...pricedBeautySlots(matchingSlots), ...basePrices),
      };
    })
    .filter(
      (r) =>
        serviceIds.length > 0 &&
        (!r.venue.source||serviceIds.length===allServiceIds.length||venueServices(r.venue,selection).some(s=>serviceIds.includes(s.id))) &&
        matchesRegions(r.venue.coordinate, region) &&
        (!amenities.length || (r.venue.connection === "mixin" && amenities.every((a) => r.venue.amenities.includes(a)))) &&
        (!discount || r.venue.discount > 0) &&
        (!installments || r.venue.installments) &&
        ((!range && !time && (r.venue.connection === "contact"||!!r.venue.source)) ||
          r.hasMatchingSlot || Number.isFinite(r.minimum)),
    )
    .sort((a, b) =>
      sort === "rating"
        ? b.venue.rating - a.venue.rating
        : a.minimum - b.minimum,
    );
  const hasUnverifiedExternalTimes = filtered.some(({ venue, slots }) =>
    venue.connection === "external" && slots.length === 0,
  );
  const externalMinimum = detail?.connection === "external"
    ? filtered.find(({ venue }) => venue.id === detail.id)?.minimum ?? Infinity
    : Infinity;
  const pins = useMemo(
    () =>
      filtered.filter(r=>!!r.venue.coordinate).map((r) => ({
        venue: {...r.venue,coordinate:r.venue.coordinate!},
        minimum: Number.isFinite(r.minimum) ? r.minimum : 0,
      })),
    [JSON.stringify(filtered.map((r) => [r.venue.id, r.venue.coordinate, r.minimum]))],
  );
  const serviceFiltered = serviceIds.length !== allServiceIds.length;
  const chips = [
    ...(serviceFiltered
      ? [
          {
            key: "service",
            type: "نوع خدمات",
            label: serviceIds.length
              ? serviceOptions
                  .filter((s) => serviceIds.includes(s.id))
                  .map((s) => s.label)
                  .join("، ")
              : "هیچکدام",
            remove: () => setServiceIds(allServiceIds),
          },
        ]
      : []),
    ...region.map((v) => ({
      key: "region" + v,
      type: "محدوده",
      label: regionOptions.find((option) => option.id === v)?.label.replace(" تهران", "") ?? v,
      remove: () => setRegion(region.filter((r) => r !== v)),
    })),
    ...amenities.map((v) => ({
      key: v,
      type: "امکانات",
      label: v,
      remove: () => setAmenities(amenities.filter((a) => a !== v)),
    })),
    ...(range
      ? [
          {
            key: "price",
            type: "قیمت",
            label: `${price(range[0])} تا ${price(range[1])}`,
            remove: () => setRange(null),
          },
        ]
      : []),
    ...(time
      ? [
          {
            key: "time",
            type: "نوبت",
            label: `${clockLabel(time[0])} تا ${clockLabel(time[1])}`,
            remove: () => setTime(null),
          },
        ]
      : []),
    ...(discount
      ? [
          {
            key: "discount",
            type: "مزایا",
            label: "تخفیف دار",
            remove: () => setDiscount(false),
          },
        ]
      : []),
    ...(installments
      ? [
          {
            key: "installments",
            type: "پرداخت",
            label: "رزرو قسطی",
            remove: () => setInstallments(false),
          },
        ]
      : []),
  ];
  function clearFilters() {
    setServiceIds(allServiceIds);
    onSelection({ ...selection, serviceId: null });
    setRegion([]);
    setAmenities([]);
    setRange(null);
    setTime(null);
    setDiscount(false);
    setInstallments(false);
  }
  function open(v: BeautyVenue) {
    setHandoffError("");
    setDetail(v);
    setDetailService(
      serviceIds.length === 1
        ? serviceIds[0]
        : venueServices(v, selection).find((s) => serviceIds.includes(s.id))
            ?.id || null,
    );
    setDetailDate(selection.date);
    setBookingCart([]);
    setNailQuantities({});
    setPicked(null);
    setProvider(venueProviders(v)[0]);
    setTab("booking");
    setReview(false);
  }
  const detailSelection = {
    ...selection,
    serviceId: detailService,
    date: detailDate,
  };
  const providers = detail ? venueProviders(detail,detailService) : [];
  const activeProvider = providers.includes(provider || "") ? provider! : providers[0];
  const nailOptions = nailOptionsFor(detail?.live?.venue.beauty?.nailExtras, detailService);
  function slotsForExtras(value: Record<string, number>) {
    return detail && detailService
      ? allDemoSlots(detail, detailSelection, detailDate, Date.now(), nailExtraRequests(nailOptions, value))
        .filter(slot => (slot.providerId || slot.provider) === activeProvider)
      : [];
  }
  const detailSlots = slotsForExtras({});
  const freeDetailSlots=detailSlots.filter(s=>s.available&&!bookingCart.some(i=>i.date===detailDate&&Number(s.time.slice(0,2))*60+Number(s.time.slice(3))<Number(i.time.slice(0,2))*60+Number(i.time.slice(3))+i.duration&&Number(i.time.slice(0,2))*60+Number(i.time.slice(3))<Number(s.time.slice(0,2))*60+Number(s.time.slice(3))+s.duration));
  const listedServices = detail && detail.connection !== "mixin"
    ? venueServices(detail, selection)
    : [];
  const listedAddons = detail?.connection === "external" ? [...new Set([
    ...(listedServices.some(service => service.id === detail.source?.coverage?.serviceId) ? detail.source?.addons ?? [] : []),
    ...(detail.source?.serviceAddons ?? []).filter(addon => addon.category === selection.category).map(addon => addon.name),
  ])] : [];
  const detailSpec = detail
    ? venueServices(detail, detailSelection).find((s) => s.id === detailService)
    : null;
  const route = (v: BeautyVenue) =>
    v.connection === "mixin"
      ? "رزرو سریع"
      : v.connection === "external"
        ? "رزرو در سایت سالن"
        : "مشاهده اطلاعات تماس";
  const instagramUrl = instagramProfileUrl(detail?.instagram || null);
  async function continueCheckout(){
    if(!detail?.live || !chosenSlots.length || handoffLoading)return;
    setHandoffLoading(true);setHandoffError("");
    try{
      const fresh=await onRefresh();
      const venue=fresh&&liveBeautyVenues(fresh).find(v=>v.id===detail.id);
      for(const item of chosenSlots){
        const slot=venue&&allDemoSlots(venue,{...detailSelection,date:item.date,serviceId:item.serviceId||null},item.date,Date.now(),item.nailExtras).find(s=>s.resourceId===item.resourceId&&s.time===item.time);
        if(!slot?.available || slot.price!==item.price || slot.duration!==item.duration){setReview(false);throw Error("وضعیت یا قیمت نوبت تغییر کرده؛ دوباره انتخاب کن.");}
      }
      if(!venue)throw Error('سالن در دسترس نیست.');
      const items=chosenSlots.map(s=>({specialist:s.providerId,service:s.serviceId,date:s.date,time:s.time,...(s.nailExtras?.length ? {nailExtras:s.nailExtras} : {})})),first=items[0];
      const response=await fetch('/api/salon-handoff',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({venueId:venue.id,selection:{...first,items,theme:dark?'dark':'light',review:'1',source:'torob'}}),signal:AbortSignal.timeout(12000)});
      const result=await response.json();if(!response.ok)throw Error(result.error || 'انتقال انجام نشد.');
      window.location.assign(result.url);
    }catch(e){setHandoffError((e as Error).message);}finally{setHandoffLoading(false);}
  }
  const total = chosenSlots.reduce((sum, slot) => sum + slot.price, 0);
  function bookingActions(collapse?: () => void) {
    if (!detail) return null;
    return <>
        {detail.connection==="mixin"&&(picked||collapse)&&<button type="button" className="secondary-button booking-add-service" disabled={chosenSlots.length>=6||handoffLoading} onClick={()=>{
          collapse?.();
          if (picked) setBookingCart(chosenSlots);
          setPicked(null);
          setNailQuantities({});
          if (collapse) requestAnimationFrame(() => details.current?.querySelector(".beauty-service-selection")?.scrollIntoView({block:"start"}));
        }}><Icon name="plus" size={16}/><span>خدمت دیگر</span></button>}
        <button
          type="button"
          className="primary-button"
          disabled={detail.connection === "mixin" && (!chosenSlots.length||handoffLoading)}
          onClick={() => {
            collapse?.();
            if (review) {
              setReview(false);
              return;
            }
            if (detail.connection === "mixin") {
              if (
                picked &&
                new Date(`${detailDate}T${picked.time}:00+03:30`).getTime() <=
                  Date.now()
              ) {
                setPicked(null);
                onNotify("زمان این نوبت گذشته؛ نوبت دیگری را انتخاب کن.");
                return;
              }
              if(!user){onLogin();return;}
              void continueCheckout();
            } else if (detail.connection === "external" && detail.source?.bookingUrl) {
              window.location.assign(detail.source.bookingUrl);
            } else if (detail.connection === "contact" && detail.source?.phone) {
              window.location.assign("tel:" + detail.source.phone);
            } else {
              onNotify(detail.connection === "external" ? "لینک رزرو سالن در دسترس نیست." : "شماره تماس ثبت نشده است.");
            }
          }}
        >
          {review
            ? "ویرایش رزرو"
            : detail.connection === "mixin"
              ? "نهایی کردن رزرو"
              : detail.connection === "external"
                ? "رزرو در سایت سالن"
                : "تماس با سالن"}
          <Icon
            name={detail.connection === "contact" ? "phone" : detail.connection === "external" ? "external" : "chevron"}
            size={15}
            style={
              detail.connection === "mixin"
                ? { transform: "rotate(180deg)" }
                : undefined
            }
          />
        </button>
    </>;
  }
  const footer =
    detail && tab === "booking" && !review ? (
      <div className={detail.connection === "mixin" ? "dialog-actions booking-footer" :
        detail.connection === "external" ? "dialog-actions booking-footer external-booking-footer" :
          "dialog-actions external-booking-footer"}>
        {detail.connection === "external" && <div className="booking-footer-summary">
          {Number.isFinite(externalMinimum) ? <>
            <span>شروع قیمت</span>
            <strong>از {price(externalMinimum)}</strong>
          </> : <strong>قیمت در سایت سالن</strong>}
        </div>}
        {detail.connection === "mixin" && <div className="booking-footer-summary">
          {chosenSlots.length>0?<BookingSelection lines={chosenSlots.map(s=>({id:selectionKey(s),label:(venueServices(detail,{...detailSelection,serviceId:s.serviceId||null}).find(v=>v.id===s.serviceId)?.label||"خدمت")+" - "+s.provider,date:s.date,time:s.time,amount:s.price,extras:s.extraLines}))} renderFooter={collapse=><div className="dialog-actions booking-footer"><div className="booking-footer-summary"><span>مبلغ کل</span><strong>{price(total)}</strong></div>{bookingActions(collapse)}</div>} onRemove={id=>{setBookingCart(bookingCart.filter(s=>selectionKey(s)!==id));if(picked&&selectionKey({...picked,date:detailDate})===id)setPicked(null);}}/>:"مبلغ کل"}
          <strong>{chosenSlots.length ? price(total) : "ابتدا نوبت را انتخاب کن"}</strong>
        </div>}
        {bookingActions()}
      </div>
    ) : null;
  return (
    <section
      className={
        "beauty-results results-section" +
        (chips.length ? " has-active-filters" : "")
      }
      aria-label="نتایج خدمات زیبایی"
    >
      <div className="results-title">
        <div>
          <p className="eyebrow">نتیجه جستجوی شما</p>
          <h2>
            خدمات {category.label} برای {audiences.find(a=>a.id===selection.audience)?.label} در تهران <span>{number(filtered.length)} سالن</span>
          </h2>
        </div>
      </div>
      <div
        className={
          "sticky-discovery" + (chips.length ? " has-selected-filters" : "")
        }
      >
        <div className="results-toolbar">
          <button
            type="button"
            className={"filter-button " + (chips.length ? "has-filters" : "")}
            onClick={() => filters.current?.showModal()}
          >
            <Icon name="filter" size={18} />
            فیلترها{chips.length > 0 && <b>{number(chips.length)}</b>}
          </button>
          {chips.length > 0 && (
            <div className="active-filters-shell">
              <div className="active-filters" aria-label="فیلترهای انتخاب شده">
                {chips.map((c) => (
                  <button
                    className="selected-filter"
                    type="button"
                    key={c.key}
                    aria-label={`حذف فیلتر ${c.type}: ${c.label}`}
                    onClick={c.remove}
                  >
                    <span>{c.type}:</span>
                    <strong>{c.label}</strong>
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
      <VenueMap
        noun="سالن" label="نقشه سالن های زیبایی"
        pins={pins}
        selected={selected}
        onNotify={onNotify}
        onSelect={(id) => {
          setSelected(id);
          document
            .getElementById("beauty-" + id)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }}
      />
      <div className="list-heading">
        <h3>لیست سالن های زیبایی</h3>
        <label className="sort-field">
          <Icon name="sort" size={18} />
          <span>مرتب سازی:</span>
          <select
            aria-label="مرتب سازی سالن ها"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="price">کمترین قیمت</option>
            <option value="rating">بیشترین امتیاز</option>
          </select>
        </label>
      </div>
      {filtered.length === 0 ? (
        <div className="beauty-empty">
          <Icon name="search" size={34} />
          <h3>با این انتخاب ها سالن ای پیدا نشد</h3>
          <p>فیلترها را کمتر کن یا روز دیگری را ببین.</p>
          <button className="secondary-button" onClick={clearFilters}>
            پاک کردن فیلترها
          </button>
        </div>
      ) : (
        <div className="venue-list">
          {filtered.map(({ venue: v, slots, minimum }) => {
            const services = venueServices(v, selection);
            return (
            <article
              id={"beauty-" + v.id}
              className={
                "venue-card " + (selected === v.id ? "highlighted" : "")
              }
              key={v.id}
            >
              {v.discount > 0 && <DiscountRibbon percent={v.discount} />}
              <div className="venue-card-head">
                <button
                  type="button"
                  className="venue-picture beauty-venue-picture"
                  aria-label={"مشاهده " + v.name}
                  onClick={() => open(v)}
                >
                  <CategoryIcon category={selection.category!} size={46} />
                </button>
                <div className="card-heading">
                  <button
                    type="button"
                    className="venue-name"
                    onClick={() => open(v)}
                  >
                    <h3>{v.name}</h3>
                  </button>
                  <p>
                    <Icon name="pin" size={15} />
                    {v.district}
                  </p>
                  <div className="discovery-card-signals">
                    <RatingSummary rating={v.rating} count={v.reviews} />
                  </div>
                </div>
              </div>
              {v.connection === "mixin" && v.amenities.length>0&&<FitItems
                className="card-amenities amenity-tags"
                label="امکانات سالن"
                items={v.amenities.map((a) => ({
                  id: a,
                  content: (
                    <>
                      <Icon name="check" size={12} />
                      {a}
                    </>
                  ),
                }))}
                more={(n) => `و ${number(n)} امکان دیگر`}
              />}
              {services.length>0&&<FitItems
                className="venue-attributes"
                itemClassName="court-attribute-tag"
                label="خدمات"
                items={services.map((s) => ({
                  id: s.id,
                  content: s.label,
                }))}
                more={(n) => `و ${number(n)} خدمت دیگر`}
              />}
              <div className="card-slots">
                <span className="slot-caption">
                  نوبت های {dateLabel(selection.date)}
                </span>
                {v.connection === "contact" || (v.connection === "external" && !slots.length) ? (
                  <span className="contact-copy">
                    {v.connection === "contact" ? "نیازمند تماس با سالن"
                      : "نیازمند بررسی در سایت سالن"}
                  </span>
                ) : (
                  <FitItems
                    className="slot-chips"
                    itemClassName="slot-text"
                    items={Array.from(new Set(slots.map((s) => s.time)))
                      .sort()
                      .map((t) => ({
                        id: t,
                        content: (
                          <span
                            className={
                              slots.some((s) => s.time === t && matching(s)) &&
                              (range || time)
                                ? "matching-slot-time"
                                : ""
                            }
                          >
                            {clockLabel(minute(t))}
                          </span>
                        ),
                      }))}
                    more={(n) => `+ ${number(n)} نوبت دیگر`}
                  />
                )}
              </div>
              <div className="card-booking-footer">
                <span className="card-start-price">
                  {Number.isFinite(minimum) ? (
                    <>
                      {v.discount > 0 && (
                        <del>
                          {price(Math.round(minimum / (1 - v.discount / 100)))}
                        </del>
                      )}
                      از <strong>{number(minimum)}</strong> تومان
                      {(range || time) && (
                        <small className="filtered-price-note">
                          مطابق فیلتر
                        </small>
                      )}
                    </>
                  ) : (
                    <strong>{v.connection === "external" ? "قیمت در سایت سالن" : "تماس بگیرید"}</strong>
                  )}
                </span>
                <div className="card-booking-actions">
                  {v.installments && <InstallmentBadge />}
                  <button
                    type="button"
                    className={
                      v.connection === "mixin" ? "book-button" : "route-button"
                    }
                    onClick={() => open(v)}
                  >
                    {route(v)}
                    <Icon
                      name={
                        v.connection === "contact"
                          ? "phone"
                          : v.connection === "external"
                            ? "external"
                            : "chevron"
                      }
                      size={15}
                      style={
                        v.connection === "mixin"
                          ? { transform: "rotate(180deg)" }
                          : undefined
                      }
                    />
                  </button>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}
      <RelatedProducts beauty={selection.category!} audience={selection.audience!}/>
      <dialog
        ref={filters}
        aria-label="فیلتر سالن ها"
        className="discovery-dialog filter-dialog"
        onClick={(e) => {
          if (e.target === filters.current) filters.current.close();
        }}
      >
        <div className="dialog-title">
          <h2>فیلتر سالن ها</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="بستن فیلترها"
            onClick={() => filters.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="filter-content">
          <h3>نوع خدمات</h3>
          <FilterChoices
            options={serviceOptions}
            values={serviceIds}
            onChange={(ids) => {
              setServiceIds(ids);
              setRange(null);
              setTime(null);
            }}
          />
          <h3>نوبت های موجود</h3>
          {allStops.length > 1 ? (
            <PriceRange
              bounds={[allStops[0], allStops.at(-1)!]}
              value={time || [allStops[0], allStops.at(-1)!]}
              onChange={setTime}
              format={clockLabel}
              stops={allStops}
              fromLabel="از ساعت"
              labels={["از ساعت", "تا ساعت"]}
              minimumSteps={1}
            />
          ) : (
            <p className="subtle">
              {hasUnverifiedExternalTimes
                ? "ترب بیوتی به نوبت‌های این سالن‌ها دسترسی ندارد. برای دیدن وقت‌های آزاد، سایت سالن را بررسی کنید."
                : "برای این روز و فیلترهای فعلی، نوبت آزادی برای نمایش نداریم."}
            </p>
          )}
          <h3>قیمت خدمت</h3>
          {allPrices.length ? (
            <PriceRange
              bounds={bounds}
              value={range || bounds}
              onChange={setRange}
              labels={["حداقل قیمت خدمت", "حداکثر قیمت خدمت"]}
            />
          ) : (
            <p className="subtle">برای این انتخاب ها قیمت مشخصی نداریم.</p>
          )}
          <h3>محدوده جغرافیایی</h3>
          <FilterChoices
            options={regionOptions.map(({ id, label }) => ({ id, label: label.replace(" تهران", "") }))}
            values={region}
            onChange={setRegion}
          />
          <h3>امکانات سالن</h3>
          <FilterChoices
            options={beautyAmenities.map((a) => ({ id: a, label: a }))}
            values={amenities}
            onChange={setAmenities}
          />
          <h3>مزایای رزرو</h3>
          <BookingBenefits
            discounted={discount}
            installments={installments}
            onDiscounted={setDiscount}
            onInstallments={setInstallments}
          />
        </div>
        <div className="dialog-actions">
          <button className="text-button" onClick={clearFilters}>
            پاک کردن فیلترها
          </button>
          <button
            className="primary-button"
            onClick={() => filters.current?.close()}
          >
            نمایش {number(filtered.length)} سالن
          </button>
        </div>
      </dialog>
      <dialog
        ref={details}
        aria-label={detail?.name || "جزئیات سالن"}
        className="discovery-dialog venue-dialog"
        onCancel={(e) => {
          e.preventDefault();
          setDetail(null);
        }}
        onClick={(e) => {
          if (e.target === details.current) setDetail(null);
        }}
      >
        <div className="dialog-title">
          <h2>{review ? "ادامه رزرو در سایت سالن" : detail?.name}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="بستن جزئیات سالن"
            onClick={() => setDetail(null)}
          >
            <Icon name="close" />
          </button>
        </div>
        {!review && (
          <div
            className="discovery-detail-tabs mx-account-tabs"
            role="tablist"
            aria-label="جزئیات سالن"
          >
            <button
              role="tab"
              aria-selected={tab === "booking"}
              onClick={() => setTab("booking")}
            >
              {detail?.connection === "mixin" ? "رزرو سریع" : "اطلاعات سالن"}
            </button>
            <button
              role="tab"
              aria-selected={tab === "reviews"}
              onClick={() => setTab("reviews")}
            >
              نظرات کاربران
            </button>
          </div>
        )}
        <div className="venue-dialog-content">
          {handoffError && <p className="catalog-status" role="alert">{handoffError}</p>}
          {detail &&
            (tab === "reviews" ? (
              detail.live ? <SalonReviews venueId={detail.id}/> : detail.source ? <ReferralReviews key={detail.id} id={detail.id} name={detail.name} rating={detail.rating} count={detail.reviews}/> : <ReviewFeed
                title="نظرات کاربران"
                emptyMessage="بعد از انجام خدمت، از بخش سفارشات تجربه ات را بنویس."
                rows={
                  !detail.source&&detail.reviews
                    ? [
                        {
                          id: "r1",
                          name: "نگین احمدی",
                          stars: 5,
                          comment: "نوبت سر وقت انجام شد و برخورد خوبی داشتند.",
                        },
                        {
                          id: "r2",
                          name: "کاربر ترب",
                          stars: 4,
                          comment:
                            "محیط مرتب بود. برای پیدا کردن آدرس تماس گرفتم.",
                        },
                      ]
                    : []
                }
              />
            ) : review && picked ? (
              <div className="booking-handoff">
                <div className="handoff-route" aria-hidden="true"><img src={dark?mono.src:brand.src} width="48" height="48" alt=""/><Icon name="chevron" size={22} style={{transform:"rotate(180deg)"}}/><span><Icon name="external" size={26}/></span></div>
                <h3>ادامه رزرو در سایت {detail.name}</h3><p>پرداخت و پیگیری رزرو در سایت سالن انجام می شود.</p>
                <div className="handoff-summary"><strong>{detailSpec?.label} - {picked.provider}</strong><span>{dateLabel(detailDate)} - ساعت {clockLabel(minute(picked.time))}</span><strong>{price(picked.price)}</strong></div>
                {handoffLoading ? <BrandLoader label="در حال آماده کردن رزرو"/> : <button type="button" className="primary-button" onClick={()=>void continueCheckout()}>ادامه به سایت سالن<Icon name="external" size={16}/></button>}
                <button type="button" className="text-button" disabled={handoffLoading} onClick={()=>setReview(false)}>بازگشت به جزئیات رزرو</button>
              </div>
            ) : (
              <>
                <div className="beauty-salon-cover">
                  <CategoryIcon category={selection.category!} size={68} />
                  <span>{detail.name}</span>
                </div>
                <div className="detail-meta beauty-detail-meta">
                  {detail.coordinate ? (
                    <button type="button" className="beauty-location-link" onClick={()=>setMapOpen(true)} aria-label={"نمایش موقعیت "+detail.name}><Icon name="pin" size={16}/><span>{detail.fullAddress || detail.district}</span></button>
                  ) : <span className="beauty-location-link beauty-location-static"><Icon name="pin" size={16}/>{detail.fullAddress || detail.district}</span>}
                  <button type="button" className="beauty-rating-link" aria-label="مشاهده نظرات کاربران" onClick={()=>setTab("reviews")}><RatingSummary rating={detail.rating} count={detail.reviews}/></button>
                </div>
                {(detail.installments || instagramUrl) && (
                  <div className="beauty-salon-links">
                    {detail.installments && <InstallmentBadge />}
                    {instagramUrl && (
                      <a
                        className="beauty-instagram-link"
                        href={instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Icon name="instagram" size={18} />
                        <span>پیج اینستاگرام</span>
                        <Icon name="external" size={15} />
                      </a>
                    )}
                  </div>
                )}
                {detail.connection === "mixin" && detail.amenities.length>0&&<section className="detail-amenities">
                  <h3>امکانات سالن:</h3>
                  <div className="amenity-tags">
                    {detail.amenities.map((a) => (
                      <span key={a}>
                        <Icon name="check" size={14} />
                        {a}
                      </span>
                    ))}
                  </div>
                </section>}
                {detail.connection !== "mixin" ? (
                  <div className="route-explanation">
                    <h3>خدمات سالن</h3>
                    <p>{detail.connection === "contact" ? "برای هماهنگی نوبت با سالن تماس بگیر." : "خدمت و نوبت را در سایت سالن انتخاب کن."}</p>
                    {listedServices.length > 0 && <div className="amenity-tags">
                      {listedServices.map(service => <span key={service.id}>{service.label}</span>)}
                    </div>}
                    {listedAddons.length > 0 && <div className="route-extras">
                      <h4>افزودنی‌های نوبت</h4>
                      <div className="amenity-tags">
                        {listedAddons.map(addon => <span key={addon}>{addon}</span>)}
                      </div>
                    </div>}
                  </div>
                ) : (
                  <>
                    <BeautyServicePicker
                      services={venueServices(detail, selection).map(service=>({
                        ...service,
                        duration:detail.live?.venue.beauty?.offerings?.find(offer=>offer.serviceId===service.id&&offer.staffId===activeProvider)?.duration ?? service.duration,
                      }))}
                      selected={detailService}
                      onSelect={id=>{setDetailService(id);setPicked(null);setNailQuantities({});}}
                    />
                    {detailService && (
                      <section className="court-selection">
                        <h3>انتخاب متخصص</h3>
                        <div className="court-options">
                          {providers.map((p) => (
                            <button
                              key={p}
                              className={
                                "court-choice " +
                                (activeProvider === p ? "selected" : "")
                              }
                              aria-pressed={activeProvider === p}
                              onClick={() => {
                                setProvider(p);
                                setPicked(null);
                              }}
                            >
                              {providerLabel(detail,p)}
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                    <div className="detail-date mx-client-day">
                      <h3>برای چه روزی نوبت می‌خواهی؟</h3>
                      <DateNavigation
                        today={today}
                        maxDate={shiftDate(today, detail.live?.venue.bookingWindowDays || 30)}
                        value={detailDate}
                        slotLabel="نوبت"
                        onChange={(date) => {
                          setDetailDate(date);
                          setPicked(null);
                        }}
                        summaryForDate={(date) =>
                          daySummary(
                            detailSelection,
                            date,
                            detail,
                            activeProvider,
                          )
                        }
                      />
                    </div>
                    {!detailService ? (
                      <p className="selection-help">
                        برای دیدن نوبت ها، یک خدمت را انتخاب کن.
                      </p>
                    ) : (
                      <BeautyAppointmentGrid slots={freeDetailSlots} selected={picked?.id || null}
                        onSelect={id=>setPicked(slotsForExtras(nailQuantities).find(slot=>slot.id===id && slot.available) ?? null)} />
                    )}
                    <BookingExtras kind="beauty" services={nailOptions} offer={detail.live?.venue} value={nailQuantities}
                      onChange={value=>{
                        setNailQuantities(value);
                        if (picked) setPicked(slotsForExtras(value).find(slot=>slot.id===picked.id&&slot.available) ?? null);
                      }} />
                  </>
                )}
              </>
            ))}
        </div>
        {footer}
      </dialog>
      {mapOpen&&detail?.coordinate&&<VenueMap key={detail.id} noun="سالن" label={"موقعیت "+detail.name} locationOnly fullScreen onClose={()=>setMapOpen(false)} pins={[{venue:{...detail,coordinate:detail.coordinate},minimum:0}]} selected={detail.id} onSelect={()=>{}} onNotify={onNotify}/>}
    </section>
  );
}
