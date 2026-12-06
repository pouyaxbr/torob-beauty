"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Icon from "../sport/icon";
import CategoryIcon from "./category-icon";
import BookingSelection from "../mixin/booking-selection";
import FitItems from "../sport/fit-items";
import PriceRange from "../sport/price-range";
import DateNavigation from "../sport/date-navigation";
import FilterChoices, { BookingBenefits } from "../sport/filter-choices";
import TimeSlotGrid from "../sport/time-slot-grid";
import ClubReviews from "../mixin/club-reviews";
import {BrandLoader} from "../sport/loading";
import EquipmentCarousel from "../sport/equipment-carousel";
import type {Visitor} from "../mixin/visitor-login";
import type {DemoInventory} from "../../lib/sport/demo-inventory";
import {liveBeautyVenues} from "../../lib/beauty/live";
import brand from "../../../docs/assets/torob-beauty.svg";
import mono from "../../../docs/assets/torob-beauty-mono.svg";
import ReviewFeed, { RatingSummary } from "../mixin/review-feed";
import { DiscountRibbon, InstallmentBadge } from "../sport/promotions";
import { number, price, shiftDate, dateLabel } from "../../lib/sport/catalog";
import { clockLabel } from "../../lib/sport/filters";
import {
  categories,
  audiences,
  servicesFor,
  instagramProfileUrl,
  type BeautySelection,
} from "../../lib/beauty/catalog";
import {
  candidates,
  demoSlots,
  allDemoSlots,
  daySummary,
  venueServices,
  venueProviders,
  providerLabel,
  beautyAmenities,
  type BeautyVenue,
  type BeautySlot,
} from "../../lib/beauty/demo";
const VenueMap = dynamic(() => import("../sport/venue-map"), {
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
  const serviceOptions = servicesFor(selection.audience, selection.category),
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
  const [mapOpen,setMapOpen]=useState(false),[externalRedirect,setExternalRedirect]=useState(false);
  const [handoffLoading,setHandoffLoading]=useState(false),[handoffError,setHandoffError]=useState("");
  const [detailItem, setDetail] = useState<BeautyVenue | null>(null),
    [detailService, setDetailService] = useState<string | null>(null),
    [detailDate, setDetailDate] = useState(selection.date),
    [picked, setPicked] = useState<BeautySlot | null>(null),
    [provider, setProvider] = useState<string | null>(null),
    [tab, setTab] = useState("booking"),
    [review, setReview] = useState(false);
  const [bookingCart,setBookingCart]=useState<(BeautySlot & {date:string})[]>([]);
  const chosenSlots=[...bookingCart,...(picked&&!bookingCart.some(s=>s.resourceId===picked.resourceId&&s.date===detailDate&&s.time===picked.time)?[{...picked,date:detailDate}]:[])];
  const selectionKey=(s:BeautySlot & {date:string})=>s.resourceId+"/"+s.date+"/"+s.time;
  const detail=detailItem ? venues.find(v=>v.id===detailItem.id) || detailItem : null;
  const filters = useRef<HTMLDialogElement>(null),
    details = useRef<HTMLDialogElement>(null);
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
  }));
  const allPrices = rows.flatMap((r) => r.slots.map((s) => s.price));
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
    (!range || (s.price >= range[0] && s.price <= range[1])) &&
    (!time || (minute(s.time) >= time[0] && minute(s.end) <= time[1]));
  const filtered = rows
    .map((r) => ({
      ...r,
      minimum: Math.min(...r.slots.filter(matching).map((s) => s.price),...(!time&&r.venue.source?venueServices(r.venue,selection).filter(s=>serviceIds.includes(s.id)&&s.price>0&&(!range||s.price>=range[0]&&s.price<=range[1])).map(s=>s.price):[])),
    }))
    .filter(
      (r) =>
        serviceIds.length > 0 &&
        (!r.venue.source||serviceIds.length===allServiceIds.length||venueServices(r.venue,selection).some(s=>serviceIds.includes(s.id))) &&
        (!region.length || region.includes(r.venue.region)) &&
        amenities.every((a) => r.venue.amenities.includes(a)) &&
        (!discount || r.venue.discount > 0) &&
        (!installments || r.venue.installments) &&
        ((!range && !time && (r.venue.connection === "contact"||!!r.venue.source)) ||
          Number.isFinite(r.minimum)),
    )
    .sort((a, b) =>
      sort === "rating"
        ? b.venue.rating - a.venue.rating
        : a.minimum - b.minimum,
    );
  const pins = useMemo(
    () =>
      filtered.filter(r=>!!r.venue.coordinate).map((r) => ({
        venue: {...r.venue,coordinate:r.venue.coordinate!},
        minimum: Number.isFinite(r.minimum) ? r.minimum : 0,
      })),
    [JSON.stringify(filtered.map((r) => [r.venue.id, r.minimum]))],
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
      label: v,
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
    setExternalRedirect(false);
    setDetailService(
      serviceIds.length === 1
        ? serviceIds[0]
        : venueServices(v, selection).find((s) => serviceIds.includes(s.id))
            ?.id || null,
    );
    setDetailDate(selection.date);
    setBookingCart([]);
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
  const detailSlots =
    detail && detailService
      ? allDemoSlots(detail, detailSelection).filter(
          (s) => (s.providerId || s.provider) === activeProvider,
        )
      : [];
  const freeDetailSlots=detailSlots.filter(s=>s.available&&!bookingCart.some(i=>i.date===detailDate&&Number(s.time.slice(0,2))*60+Number(s.time.slice(3))<Number(i.time.slice(0,2))*60+Number(i.time.slice(3))+i.duration&&Number(i.time.slice(0,2))*60+Number(i.time.slice(3))<Number(s.time.slice(0,2))*60+Number(s.time.slice(3))+s.duration));
  const shownDetailSlots=freeDetailSlots;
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
        const slot=venue&&allDemoSlots(venue,{...detailSelection,date:item.date,serviceId:item.serviceId||null}).find(s=>s.resourceId===item.resourceId&&s.time===item.time);
        if(!slot?.available || slot.price!==item.price || slot.duration!==item.duration){setReview(false);throw Error("وضعیت یا قیمت نوبت تغییر کرده؛ دوباره انتخاب کن.");}
      }
      if(!venue)throw Error('سالن در دسترس نیست.');
      const items=chosenSlots.map(s=>({specialist:s.providerId,service:s.serviceId,date:s.date,time:s.time})),first=items[0];
      const response=await fetch('/api/club-handoff',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({venueId:venue.id,selection:{...first,items,theme:dark?'dark':'light',review:'1',source:'torob'}}),signal:AbortSignal.timeout(12000)});
      const result=await response.json();if(!response.ok)throw Error(result.error || 'انتقال انجام نشد.');
      window.location.assign(result.url);
    }catch(e){setHandoffError((e as Error).message);}finally{setHandoffLoading(false);}
  }
  const footer =
    detail && tab === "booking" && !review && !externalRedirect ? (
      <div className="dialog-actions booking-footer">
        <div className="booking-footer-summary">
          {detail.connection==="mixin"&&chosenSlots.length>0?<BookingSelection lines={chosenSlots.map(s=>({id:selectionKey(s),label:(venueServices(detail,{...detailSelection,serviceId:s.serviceId||null}).find(v=>v.id===s.serviceId)?.label||"خدمت")+" - "+s.provider,date:s.date,time:s.time,amount:s.price}))} onRemove={id=>{setBookingCart(bookingCart.filter(s=>selectionKey(s)!==id));if(picked&&selectionKey({...picked,date:detailDate})===id)setPicked(null);}}/>:"مبلغ کل"}
          <strong>
            {chosenSlots.length
              ? price(chosenSlots.reduce((sum,s)=>sum+s.price,0))
              : detail.connection === "mixin"
                ? "ابتدا نوبت را انتخاب کن"
                : detail.connection === "contact"
                  ? "تماس بگیرید"
                  : "قیمت نهایی در سایت سالن"}
          </strong>
        </div>
        {detail.connection==="mixin"&&picked&&<button type="button" className="secondary-button booking-add-service" disabled={chosenSlots.length>=6||handoffLoading} onClick={()=>{setBookingCart(chosenSlots);setPicked(null);}}><Icon name="plus" size={16}/><span>خدمت دیگر</span></button>}
        <button
          className="primary-button"
          disabled={detail.connection === "mixin" && (!chosenSlots.length||handoffLoading)}
          onClick={() => {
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
            } else if(detail.source){
              if(detail.connection==='external')setExternalRedirect(true);
              else if(detail.source.phone)window.location.assign('tel:'+detail.source.phone);
              else window.location.assign(detail.source.url);
            } else
              onNotify(
                detail.connection === "external"
                  ? "سایت سالن هنوز متصل نشده است."
                  : "شماره تماس ثبت نشده است.",
              );
          }}
        >
          {review
            ? "ویرایش رزرو"
            : detail.connection === "mixin"
              ? "نهایی کردن رزرو"
              : detail.connection === "external"
                ? "ادامه در سایت سالن"
                : "نمایش شماره تماس"}
          <Icon
            name={detail.connection === "contact" ? "phone" : "chevron"}
            size={15}
            style={
              detail.connection !== "contact"
                ? { transform: "rotate(180deg)" }
                : undefined
            }
          />
        </button>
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
          {filtered.map(({ venue: v, slots, minimum }) => (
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
                  <div className="sport-card-signals">
                    <RatingSummary rating={v.rating} count={v.reviews} />
                  </div>
                </div>
              </div>
              {v.amenities.length>0&&<FitItems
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
              <FitItems
                className="venue-attributes"
                itemClassName="court-attribute-tag"
                label="خدمات"
                items={(v.source?v.source.services.filter(s=>s.category===selection.category).map((s,i)=>({id:"source-"+i,label:s.name})):venueServices(v, selection)).map((s) => ({
                  id: s.id,
                  content: s.label,
                }))}
                more={(n) => `و ${number(n)} خدمت دیگر`}
              />
              <div className="card-slots">
                <span className="slot-caption">
                  نوبت های {dateLabel(selection.date)}
                </span>
                {v.connection === "contact" || (v.source&&!slots.length) ? (
                  <span className="contact-copy">{v.connection==="contact"?"نیازمند تماس با سالن":"نوبت را در سایت رزرو بررسی کن"}</span>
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
                    <strong>تماس بگیرید</strong>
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
          ))}
        </div>
      )}
      <EquipmentCarousel beauty={selection.category!} audience={selection.audience!}/>
      <dialog
        ref={filters}
        aria-label="فیلتر سالن ها"
        className="sport-dialog filter-dialog"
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
            <p>برای این روز نوبت آزادی نداریم.</p>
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
            options={["شمال", "غرب", "مرکز", "شرق", "جنوب"].map((r) => ({
              id: r,
              label: r,
            }))}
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
        className="sport-dialog venue-dialog"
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
            className="sport-detail-tabs mx-account-tabs"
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
              detail.live ? <ClubReviews venueId={detail.id}/> : detail.source ? <section className="route-explanation"><RatingSummary rating={detail.rating} count={detail.reviews}/><p>امتیاز ثبت شده در {detail.source.label}</p><a className="beauty-instagram-link" href={detail.source.url} target="_blank" rel="noopener noreferrer">مشاهده در {detail.source.label}<Icon name="external" size={16}/></a></section> : <ReviewFeed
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
            ) : externalRedirect&&detail.source ? <div className="booking-handoff"><div className="handoff-route" aria-hidden="true"><img src={dark?mono.src:brand.src} width="48" height="48" alt=""/><Icon name="chevron" size={22} style={{transform:'rotate(180deg)'}}/><Icon name="external" size={32}/></div><h3>ادامه رزرو در {detail.source.label}</h3><p>خدمت، نوبت و مبلغ نهایی را در سایت مقصد انتخاب و تایید کن.</p><a className="primary-button" href={detail.source.bookingUrl||detail.source.url}>رفتن به سایت رزرو<Icon name="external" size={16}/></a><button type="button" className="text-button" onClick={()=>setExternalRedirect(false)}>بازگشت به اطلاعات سالن</button></div> : review && picked ? (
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
                  <button type="button" className="beauty-location-link" onClick={()=>detail.coordinate?setMapOpen(true):onNotify("موقعیت دقیق سالن ثبت نشده؛ نشانی را با سالن بررسی کن.")} aria-label={"نمایش موقعیت "+detail.name}><Icon name="pin" size={16}/><span>{detail.district}</span></button>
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
                {detail.amenities.length>0&&<section className="detail-amenities">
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
                    <h3>{detail.connection==="contact"?"هماهنگی مستقیم با سالن":"رزرو در سایت سالن"}</h3>
                    <p>{detail.connection==="contact"?"برای قیمت و نوبت خالی با سالن تماس بگیر.":"خدمت و نوبت را در سایت سالن انتخاب کن و رزرو را همان جا انجام بده."}</p>
                    {detail.source&&<p className="mx-muted"><a href={detail.source.url} target="_blank" rel="noopener noreferrer">منبع: {detail.source.label}</a>{detail.source.attribution&&" - OpenStreetMap"}</p>}
                    {detail.source?.phone&&<a className="beauty-instagram-link" href={"tel:"+detail.source.phone}><Icon name="phone" size={17}/><bdi>{detail.source.phone.replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d])}</bdi></a>}
                    {detail.source?<dl className="source-service-prices">{detail.source.services.filter(s=>s.category===selection.category).map((s,i)=><div key={i}><dt>{s.name}</dt><dd>{s.price!==null?price(s.price):"قیمت در سایت سالن"}</dd></div>)}</dl>:<div className="amenity-tags">{venueServices(detail,selection).map(s=><span key={s.id}>{s.label}</span>)}</div>}
                  </div>
                ) : (
                  <>
                    <section className="beauty-service-selection">
                      <h3>انتخاب خدمت</h3>
                      <div className="service-options">
                        {venueServices(detail, selection).map((s) => (
                          <button
                            key={s.id}
                            className={
                              "service-option " +
                              (detailService === s.id ? "selected" : "")
                            }
                            aria-pressed={detailService === s.id}
                            onClick={() => {
                              setDetailService(s.id);
                              setPicked(null);
                            }}
                          >
                            <span className="service-radio" />
                            <span>
                              <strong>{s.label}</strong><small>{number(detail.live?.venue.beauty?.offerings?.find(o=>o.serviceId===s.id&&o.staffId===activeProvider)?.duration||s.duration)} دقیقه</small>
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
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
                    <div className="detail-date">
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
                      <>{!shownDetailSlots.length?<div className="mx-empty mx-client-empty"><Icon name="calendar" size={38}/><h3>نوبت آزادی برای این روز نداریم</h3><p>روز دیگری یا متخصص دیگری را انتخاب کن.</p></div>:<TimeSlotGrid
                        slots={shownDetailSlots.map((s) => ({
                          ...s,
                          stateLabel:
                            s.state === "reserved"
                              ? "رزرو شده"
                              : s.state === "closed"
                                ? "بسته"
                                : s.state === "expired"
                                  ? "زمان گذشته"
                                  : undefined,
                        }))}
                        selected={picked?.id || null}
                        onSelect={(id) =>
                          setPicked(
                            detailSlots.find((s) => s.id === id) || null,
                          )
                        }
                      />}</>
                    )}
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
