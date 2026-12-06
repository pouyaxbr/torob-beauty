"use client";
import { useState, type ReactNode } from "react";
import { number, type Venue } from "../../lib/sport/catalog";
import { facilityOptions, serviceCatalog, sportsOptions } from "../../lib/sport/mixin-model";
import {
  themeColors,
  type ClubAppearance,
} from "../../lib/sport/club-calendar";
import { suggestRegions } from "../../lib/sport/location";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import LocationPicker, { type ClubLocation } from "./location-picker";
import { Choice, NumberInput } from "./controls";
import Icon from "../sport/icon";
import {beautySetup,beautyServiceOptions} from "../../lib/beauty/mixin";
import {audiences,type Audience} from "../../lib/beauty/catalog";
import {beautyAmenities} from "../../lib/beauty/demo";
export default function ClubSettings({
  venue,
  pending,
  onSave,
  children,
  onAppearance,
  beauty = false,
}: {
  beauty?: boolean;
  venue: Venue;
  pending: boolean;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  children?: ReactNode;
  onAppearance?: (a: ClubAppearance) => void;
}) {
  const setup=beautySetup(venue.beauty);
  const [accepted,setAccepted]=useState<Audience[]>(setup.audiences || [setup.audience]);
  const [instagram,setInstagram]=useState(venue.instagram || "");
  const [name, setName] = useState(venue.name),
    [phone, setPhone] = useState(venue.contactPhone || "");
  const [location, setLocation] = useState<ClubLocation>({
    coordinate: venue.coordinate,
    district: venue.district,
    regions: venue.regions || suggestRegions(venue.coordinate),
  });
  const [sports, setSports] = useState(venue.sports),
    [amenities, setAmenities] = useState(venue.amenities);
  const [appearance, _setAppearance] = useState<ClubAppearance>(
    venue.appearance || { mode: "light", color: "red" },
  );
  const setAppearance = (a: ClubAppearance) => {
    _setAppearance(a);
    onAppearance?.(a);
  };
  const [days, setDays] = useState(venue.bookingWindowDays || 14),
    [policy, setPolicy] = useState(venue.cancellationPolicy || "");
  const formKey = JSON.stringify({instagram,accepted,name:name.trim(),phone,location,sports:[...sports].sort(),amenities:[...amenities].sort(),appearance,days,policy:policy.trim()});
  const [savedKey, setSavedKey] = useState(formKey);
  const dirty = formKey !== savedKey;
  return (
    <form
      className="mixin-panel mx-settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!location.coordinate) return;
        const saved = await onSave(
          {
            type: "club-settings",
            ...(beauty ? {beautyAudiences:accepted} : {}),
            venueId: venue.id,
            name,
            ...(beauty?{instagram}:{}),
            district: location.district,
            coordinate: location.coordinate,
            sports,
            amenities,
            appearance,
            bookingWindowDays: days,
            contactPhone: phone,
            cancellationPolicy: policy,
          },
          "تنظیمات سالن ذخیره شد.",
        );
        if (saved) setSavedKey(formKey);
      }}
    >
      <div className="mx-settings-form-heading"><h2>تنظیمات سایت</h2></div>
      <section className="mx-settings-section mx-editor-form">
        <h3>اطلاعات و موقعیت سالن</h3>
        <div className="mx-form-grid">
          <label>
            نام سالن
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={160}
            />
          </label>
          <label>
            شماره تماس سالن
            <NumberInput
              value={phone}
              onValue={setPhone}
              grouped={false}
              maxLength={11}
            />
          </label>
        </div>
        {beauty && <label>پیج اینستاگرام<input value={instagram} onChange={e=>setInstagram(e.target.value)} dir="ltr" maxLength={200} placeholder="@username"/><small className="mx-muted">نام کاربری یا لینک پیج سالن</small></label>}
        <LocationPicker value={location} onChange={setLocation} />
      </section>
      <section className="mx-settings-section" id="mixin-facilities" tabIndex={-1} aria-labelledby="mixin-facilities-title">
        <h3 id="mixin-facilities-title">{beauty ? "پذیرش و امکانات سالن" : "ورزش ها و امکانات"}</h3>
        {beauty ? <fieldset className="mx-settings-choices"><legend>پذیرش سالن</legend><div className="mx-choice-row">{audiences.map(a=>{
          const remaining=accepted.filter(id=>id!==a.id);
          const allowed=beautyServiceOptions(remaining);
          const locked=accepted.includes(a.id) && (!remaining.length || setup.serviceIds.some(id=>!allowed.some(s=>s.id===id)));
          return <Choice key={a.id} selected={accepted.includes(a.id)} disabled={locked} onClick={()=>setAccepted(accepted.includes(a.id)?remaining:[...accepted,a.id])}>{a.label}</Choice>;
        })}</div></fieldset> : <fieldset className="mx-settings-choices">
          <legend>ورزش های سالن</legend>
          <div className="mx-choice-row">
            {sportsOptions.map((s) => (
              <Choice
                key={s.id}
                selected={sports.includes(s.id)}
                disabled={venue.courts.some((c) => c.sport === s.id)}
                onClick={() =>
                  setSports(
                    sports.includes(s.id)
                      ? sports.filter((x) => x !== s.id)
                      : [...sports, s.id],
                  )
                }
              >
                <Icon name={s.id} size={20} />
                {s.label}
              </Choice>
            ))}
          </div>
          <p className="mx-muted">
            ورزشی که زمین دارد، قابل حذف نیست.
          </p>
        </fieldset>}
        <fieldset className="mx-settings-choices">
          <legend>امکانات سالن</legend>
          <div className="mx-choice-row">
            {(beauty ? beautyAmenities : [...new Set([...facilityOptions, ...venue.amenities])].filter(a=>!serviceCatalog.some(s=>s.name===a))).map((a) => (
              <Choice
                key={a}
                selected={amenities.includes(a)}
                onClick={() =>
                  setAmenities(
                    amenities.includes(a)
                      ? amenities.filter((x) => x !== a)
                      : [...amenities, a],
                  )
                }
              >
                {a}
              </Choice>
            ))}
          </div>
        </fieldset>
        {!beauty && <fieldset className="mx-settings-choices">
          <legend>خدمات جانبی</legend>
          <div className="mx-choice-row">{serviceCatalog.map(service=><Choice key={service.name} selected={amenities.includes(service.name)} onClick={()=>setAmenities(amenities.includes(service.name) ? amenities.filter(a=>a!==service.name) : [...amenities,service.name])}>{service.name}</Choice>)}</div>
          <p className="mx-muted">قیمت و موجودی این موارد را در بخش خدمات تعیین کن.</p>
        </fieldset>}
      </section>
      <section className="mx-settings-section mx-editor-form" id="mixin-booking-rules" tabIndex={-1} aria-labelledby="mixin-booking-rules-title">
        <h3 id="mixin-booking-rules-title">قواعد رزرو</h3>
        <fieldset className="mx-settings-choices mx-booking-window-choices">
          <legend>تا چند روز آینده امکان رزرو باشد؟</legend>
          <div className="mx-choice-row">{[7,14,30,60,90].map(value=><Choice key={value} selected={days===value} onClick={()=>setDays(value)}>{number(value)} روز</Choice>)}</div>
          <p className="mx-muted">این بازه هر روز جلو می رود؛ نوبت ها از برنامه هفتگی ساخته می شوند.</p>
        </fieldset>
        <label>
          شرایط حضور و لغو رزرو
          <textarea
            value={policy}
            onChange={(e) => setPolicy(e.target.value)}
            rows={4}
            maxLength={1000}
          />
        </label>
        <p className="mx-muted">کاربر این متن را پیش از رزرو می بیند. پیگیری لغو و بازگشت وجه با سالن است.</p>
      </section>
      <section className="mx-settings-section">
        <h3>ظاهر سایت و پنل</h3>
        <p className="mx-muted">پیش نمایش را ببین و برای اعمال در سایت، تغییرات را ذخیره کن.</p>
        <div className="mx-choice-row">
          {(["light", "dark"] as const).map((mode) => (
            <Choice key={mode} selected={appearance.mode===mode} onClick={()=>setAppearance({...appearance,mode})}>
              <Icon name={mode === "light" ? "sun" : "moon"} size={18}/>{mode === "light" ? "روشن" : "تاریک"}
            </Choice>
          ))}
        </div>
        <div className="mx-theme-swatches" role="group" aria-label="رنگ سایت">
          {themeColors.map((c) => (
            <button
              key={c.id}
              type="button"
              className={appearance.color === c.id ? "selected" : ""}
              aria-label={c.label}
              aria-pressed={appearance.color === c.id}
              onClick={() => setAppearance({ ...appearance, color: c.id })}
            >
              <span
                style={{
                  background: appearance.mode === "light" ? c.light : c.dark,
                }}
              />
              {c.label}
              {appearance.color === c.id && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
        <div
          className={"mx-theme-preview " + appearance.mode}
          style={
            {
              "--preview-on-accent":
                appearance.mode === "dark"
                  ? "#161c29"
                  : themeColors.find((c) => c.id === appearance.color)!
                      .lightText,
              "--preview-accent": themeColors.find(
                (c) => c.id === appearance.color,
              )![appearance.mode],
            } as React.CSSProperties
          }
        >
          <div>
            <strong>{name || "نام سالن"}</strong>
            <p>{beauty ? "خدمت مورد نظرت را انتخاب کن و نوبت های خالی را ببین." : "زمین مناسب را انتخاب کن و سانس های خالی را ببین."}</p>
          </div>
          <span>{beauty ? "مشاهده نوبت ها" : "مشاهده سانس ها"}</span>
        </div>
      </section>
      {children}
      <div className="mx-settings-save mx-form-actions">
        <span className={"mx-settings-save-state" + (dirty ? " is-dirty" : "")} role="status"><Icon name={dirty ? "alert" : "check"} size={17}/>{dirty ? "تغییرات ذخیره نشده" : "تغییری برای ذخیره نیست"}</span>
        <button
          className="mixin-primary"
          disabled={pending || !location.coordinate || (!beauty && !sports.length) || (!dirty && !!venue.settingsCompletedAt)}
        >
          <Icon name="check" size={18} />
          {pending ? "در حال ذخیره..." : "ذخیره تغییرات"}
        </button>
      </div>
    </form>
  );
}
