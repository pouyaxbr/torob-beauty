"use client";
import { useState } from "react";
import type { Venue } from "../../lib/booking/catalog";
import { number } from "../../lib/booking/catalog";
import { beautySetup, type BeautyStaff } from "../../lib/beauty/mixin";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import { requestId } from "../../lib/shared/request-id";
import Icon from "../discovery/icon";
import Modal, { ConfirmDialog, FormActions } from "./modal";
// Same cards, actions and editor shell as Courts; staff has no photo or ground attributes.
export default function Staff({
  venue,
  pending,
  onSave,
}: {
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
}) {
  const setup = beautySetup(venue.beauty);
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<BeautyStaff | null>(null),
    [deleting, setDeleting] = useState<BeautyStaff | null>(null),
    [name, setName] = useState("");
  const save = (staff: BeautyStaff[], message: string) =>
    onSave(
      { type: "beauty-setup", venueId: venue.id, setup: { ...setup, staff,offerings:setup.offerings?.filter(o=>staff.some(p=>p.id===o.staffId)) } },
      message,
    );
  function begin(person?: BeautyStaff) {
    setEditing(person || null);
    setName(person?.name || "");
    setOpen(true);
  }
  return (
    <>
      <div className="mx-panel-title mx-courts-heading">
        <h2>متخصصان سالن</h2>
        <span className="mx-badge">{number(setup.staff.length)} متخصص</span>
        <button className="mixin-primary" onClick={() => begin()}>
          <Icon name="plus" size={17} />
          افزودن متخصص
        </button>
      </div>
      {!setup.staff.length && (
        <section className="mixin-panel mx-empty">
          <Icon name="user" size={40} />
          <h2>هنوز متخصصی ثبت نکرده ای</h2>
          <p>
            متخصصان را اضافه کن؛ قیمت و مدت را در خدمات و ساعت حضور را در تقویم مشخص کن.
          </p>
          <button className="mixin-primary" onClick={() => begin()}>
            افزودن اولین متخصص
          </button>
        </section>
      )}
      <div className="mx-ground-grid">
        {setup.staff.map((person) => (
          <article className="mx-ground-card" key={person.id}>
            <div className="mx-ground-details">
              <header>
                <h3>{person.name}</h3>
                <span className="mx-ground-sport">
                  <Icon name="user" size={18} />
                </span>
              </header>
              <div className="mx-ground-availability">
                <span>پذیرش نوبت</span>
                <button
                  type="button"
                  className={"mx-toggle " + (person.active ? "on" : "")}
                  role="switch"
                  aria-checked={person.active}
                  aria-label={"فعال بودن " + person.name}
                  disabled={pending}
                  onClick={() =>
                    void save(
                      setup.staff.map((p) =>
                        p.id === person.id ? { ...p, active: !p.active } : p,
                      ),
                      person.active ? "متخصص غیرفعال شد." : "متخصص فعال شد.",
                    )
                  }
                >
                  <span />
                  {person.active ? "فعال" : "غیرفعال"}
                </button>
              </div>
              <div className="mx-ground-attributes">
                <span className="mx-badge">
                  {number(
                    setup.calendars.filter((c) =>
                      c.staffIds.includes(person.id),
                    ).length,
                  )}{" "}
                  تقویم
                </span>
              </div>
              <footer>
                <button className="mx-outline" onClick={() => begin(person)}>
                  <Icon name="edit" size={18} />
                  ویرایش متخصص
                </button>
                <button
                  type="button"
                  className="mx-outline mx-ground-delete"
                  aria-label={"حذف متخصص " + person.name}
                  title="حذف متخصص"
                  disabled={pending}
                  onClick={() => setDeleting(person)}
                >
                  <Icon name="trash" size={18} />
                </button>
              </footer>
            </div>
          </article>
        ))}
      </div>
      <Modal
        open={open}
        title={editing ? "ویرایش متخصص" : "افزودن متخصص"}
        busy={pending}
        onClose={() => setOpen(false)}
      >
        <form
          className="mx-editor-form mx-court-editor"
          onSubmit={async (e) => {
            e.preventDefault();
            const person = {
              id: editing?.id || "staff-" + requestId(),
              name: name.trim(),
              active: editing?.active ?? true,
            };
            if (
              await save(
                editing
                  ? setup.staff.map((p) => (p.id === person.id ? person : p))
                  : [...setup.staff, person],
                "اطلاعات متخصص ذخیره شد.",
              )
            )
              setOpen(false);
          }}
        >
          <section className="mx-court-form-section">
            <label>
              نام و نام خانوادگی
              <input
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </section>
          <FormActions
            label="ذخیره متخصص"
            pending={pending}
            disabled={name.trim().length < 2}
            onCancel={() => setOpen(false)}
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="حذف متخصص"
        message={
          (setup.calendars.some((c) => c.staffIds.includes(deleting?.id || "")))
            ? "این متخصص به تقویم متصل است. ابتدا اتصال تقویم را تغییر بده؛ برای توقف پذیرش نوبت می توانی او را غیرفعال کنی."
            : `متخصص «${deleting?.name || ""}» حذف شود؟`
        }
        label="حذف متخصص"
        pending={pending}
        disabled={setup.calendars.some(c=>c.staffIds.includes(deleting?.id || ""))}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (
            deleting &&
            (await save(
              setup.staff.filter((p) => p.id !== deleting.id),
              "متخصص حذف شد.",
            ))
          )
            setDeleting(null);
        }}
      />
    </>
  );
}
