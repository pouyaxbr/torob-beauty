"use client";
import { useState } from "react";
import type { Court, Venue, Sport } from "../../lib/sport/catalog";
import { number, sportLabel } from "../../lib/sport/catalog";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { sportsOptions } from "../../lib/sport/mixin-model";
import { requestId } from "../../lib/shared/request-id";
import { Choice } from "./controls";
import CourtPhotos, { imageUrl } from "./court-photos";
import Modal, { ConfirmDialog, FormActions } from "./modal";
import Icon from "../sport/icon";
export default function Courts({
  venue,
  pending,
  onSave,
}: {
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
}) {
  const [deleting, setDeleting] = useState<Court | null>(null);
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Court | null>(null),
    [busy, setBusy] = useState(false);
  const [name, setName] = useState(""),
    [sport, setSport] = useState<Sport>(venue.sports[0]),
    [surface, setSurface] = useState("هاردکورت"),
    [indoor, setIndoor] = useState(false),
    [photos, setPhotos] = useState<string[]>([]);
  function start(c?: Court) {
    setEditing(c || null);
    setName(c?.name || "");
    setSport(c?.sport || venue.sports[0]);
    setSurface(
      c?.surface || (venue.sports[0] === "padel" ? "چمن مصنوعی" : "هاردکورت"),
    );
    setIndoor(c?.indoor || false);
    setPhotos(c?.photos || []);
    setOpen(true);
  }
  return (
    <>
      <ConfirmDialog open={!!deleting} title="حذف زمین" message={`زمین «${deleting?.name || ""}» و سانس های آن حذف شوند؟ زمین دارای سفارش برای حفظ سوابق قابل حذف نیست.`} label="حذف زمین" pending={pending} onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting && await onSave({type:"delete-court",venueId:venue.id,courtId:deleting.id},"زمین حذف شد.")) setDeleting(null); }}/>
      <div className="mx-panel-title mx-courts-heading">
        <h2>زمین های سالن</h2>
        <span className="mx-badge">{number(venue.courts.length)} زمین</span>
        <button className="mixin-primary" onClick={() => start()}>
          <Icon name="plus" size={17} />
          افزودن زمین
        </button>
      </div>
      {open && (
        <Modal
          open={open}
          title={editing ? "ویرایش زمین" : "افزودن زمین"}
          busy={pending || busy}
          onClose={() => setOpen(false)}
        >
          <form
            className="mx-editor-form mx-court-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              const action: InventoryAction = editing
                ? {
                    type: "update-venue",
                    venue: {
                      ...venue,
                      courts: venue.courts.map((c) =>
                        c.id === editing.id
                          ? { ...c, name, surface, indoor, photos }
                          : c,
                      ),
                    },
                  }
                : {
                    type: "add-court",
                    venueId: venue.id,
                    id: "court-" + requestId(),
                    name,
                    sport,
                    surface,
                    indoor,
                    photos,
                  };
              if (
                await onSave(
                  action,
                  editing
                    ? "اطلاعات زمین ذخیره شد."
                    : "زمین اضافه شد؛ در تقویم برایش برنامه هفتگی بساز.",
                )
              )
                setOpen(false);
            }}
          >
            <section className="mx-court-form-section">
            <label>
              نام زمین
              <input
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <fieldset>
              <legend>ورزش</legend>
              <div className="mx-choice-row">
                {sportsOptions
                  .filter((s) => venue.sports.includes(s.id))
                  .map((s) => (
                    <Choice
                      key={s.id}
                      selected={sport === s.id}
                      disabled={!!editing && editing.sport !== s.id}
                      onClick={() => {
                        setSport(s.id);
                        setSurface(
                          s.id === "padel" ? "چمن مصنوعی" : "هاردکورت",
                        );
                      }}
                    >
                      <Icon name={s.id} size={20} />
                      {s.label}
                    </Choice>
                  ))}
              </div>
            </fieldset>
            </section>
            <section className="mx-court-form-section">
            <h3>مشخصات زمین</h3>
            <fieldset>
              <legend>نوع کف</legend>
              <div className="mx-choice-row">
                {["خاک رس", "هاردکورت", "چمن مصنوعی"].map((s) => (
                  <Choice
                    key={s}
                    selected={surface === s}
                    onClick={() => setSurface(s)}
                  >
                    {s}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>فضای زمین</legend>
              <div className="mx-choice-row">
                <Choice selected={!indoor} onClick={() => setIndoor(false)}>
                  روباز
                </Choice>
                <Choice selected={indoor} onClick={() => setIndoor(true)}>
                  سرپوشیده
                </Choice>
              </div>
            </fieldset>
            </section>
            <section className="mx-court-form-section">
              <CourtPhotos value={photos} onChange={setPhotos} onBusy={setBusy} />
            </section>
            <FormActions
              label="ذخیره زمین"
              pending={pending || busy}
              disabled={photos.length < 1}
              onCancel={() => setOpen(false)}
            />
          </form>
        </Modal>
      )}
      {!venue.courts.length && !open && (
        <section className="mixin-panel mx-empty">
          <Icon name="field" size={40} />
          <h2>هنوز زمینی ثبت نکرده ای</h2>
          <p>نام، نوع زمین و عکس ها را اضافه کن؛ سپس برنامه هفتگی بساز.</p>
          <button className="mixin-primary" onClick={() => start()}>
            افزودن اولین زمین
          </button>
        </section>
      )}
      <div className="mx-ground-grid">
        {venue.courts.map((c) => (
          <article className="mx-ground-card" key={c.id}>
            <div className="mx-ground-media">
              {c.photos?.[0] ? <img className="mx-ground-cover" src={imageUrl(c.photos[0])} alt={c.name} loading="lazy" /> : <div className="mx-ground-no-photo"><Icon name="field" size={36} /><span>هنوز عکسی اضافه نشده</span></div>}
              {!!c.photos?.length && <span className="mx-ground-photo-count">{number(c.photos.length)} عکس</span>}
            </div>
            <div className="mx-ground-details">
              <header><h3>{c.name}</h3><span className="mx-ground-sport"><Icon name={c.sport} size={18} />{sportLabel(c.sport)}</span></header>
              <div className="mx-ground-availability"><span>پذیرش رزرو</span><button type="button" className={"mx-toggle "+(c.active !== false ? "on" : "")} role="switch" aria-checked={c.active !== false} aria-label={"فعال بودن " + c.name} disabled={pending} onClick={()=>void onSave({type:"set-court-active",venueId:venue.id,courtId:c.id,active:c.active===false}, c.active===false ? "زمین فعال شد." : "زمین غیرفعال شد؛ رزروهای قبلی حفظ شدند.")}><span/>{c.active===false ? "غیرفعال" : "فعال"}</button></div>
              <div className="mx-ground-attributes"><span className="mx-badge">{c.surface}</span><span className="mx-badge">{c.indoor ? "سرپوشیده" : "روباز"}</span></div>
              <footer><button className="mx-outline" onClick={() => start(c)} aria-label={"ویرایش زمین " + c.name}><Icon name="edit" size={18} />ویرایش زمین</button><button type="button" className="mx-outline mx-ground-delete" aria-label={"حذف زمین " + c.name} title="حذف زمین" disabled={pending} onClick={()=>setDeleting(c)}><Icon name="trash" size={18}/></button></footer>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
