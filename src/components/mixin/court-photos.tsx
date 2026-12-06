"use client";
import { useState, useRef } from "react";
import Icon from "../sport/icon";
import { ConfirmDialog } from "./modal";
import { number } from "../../lib/sport/catalog";
export const imageUrl = (id: string) =>
  "/api/mixin/image?id=" + encodeURIComponent(id);
export default function CourtPhotos({
  value,
  onChange,
  onBusy,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  onBusy?: (b: boolean) => void;
}) {
  const [deletingPhoto, setDeletingPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  return (
    <fieldset className="mx-court-photos">
      <ConfirmDialog open={!!deletingPhoto} title="حذف عکس" message="این عکس از تصاویر زمین حذف شود؟ تغییرات بعد از ذخیره زمین اعمال می شوند." label="حذف عکس" onClose={()=>setDeletingPhoto(null)} onConfirm={()=>{onChange(value.filter(id=>id!==deletingPhoto));setDeletingPhoto(null);}}/>
      <legend>عکس های زمین</legend>
      <p className="mx-muted">
        ۱ تا ۵ عکس JPEG، PNG یا WebP؛ مجموعا حداکثر ۵ مگابایت. عکس ها پیش از
        ارسال بهینه می شوند.
      </p>
      <div className="mx-photo-list">
        {value.map((id, i) => (
          <div key={id}>
            <img src={imageUrl(id)} alt={"عکس زمین " + number(i + 1)} />
            <button
              type="button"
              className="mx-outline"
              aria-label={"حذف عکس " + number(i + 1)}
              disabled={busy}
              onClick={() => setDeletingPhoto(id)}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          setError("");
          if (!files.length) return;
          if (
            files.length + value.length > 5 ||
            files.reduce((s, f) => s + f.size, 0) > 5 * 1024 * 1024
          ) {
            setError("حداکثر ۵ عکس با مجموع حجم ۵ مگابایت انتخاب کن.");
            return;
          }
          setBusy(true);
          onBusy?.(true);
          const ids = [...value];
          try {
            for (const file of files) {
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(file.type)
              )
                throw Error("فرمت عکس پشتیبانی نمی شود.");
              const bitmap = await createImageBitmap(file);
              const ratio = Math.min(
                1,
                1600 / Math.max(bitmap.width, bitmap.height),
              );
              const canvas = document.createElement("canvas");
              canvas.width = Math.round(bitmap.width * ratio);
              canvas.height = Math.round(bitmap.height * ratio);
              canvas
                .getContext("2d")!
                .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              bitmap.close();
              const blob = await new Promise<Blob>((resolve, reject) =>
                canvas.toBlob(
                  (b) => (b ? resolve(b) : reject(Error("عکس آماده نشد."))),
                  "image/webp",
                  0.82,
                ),
              );
              if (blob.size > 2 * 1024 * 1024)
                throw Error(
                  "حجم این عکس بعد از بهینه سازی هم زیاد است؛ تصویر کوچک تری انتخاب کن.",
                );
              const data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () =>
                  resolve(String(reader.result).split(",")[1]);
                reader.onerror = () => reject(Error("خواندن عکس انجام نشد."));
                reader.readAsDataURL(blob);
              });
              const r = await fetch("/api/mixin/images", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ mime: blob.type, data }),
              });
              const j = await r.json();
              if (!r.ok) throw Error(j.error);
              ids.push(j.id);
              onChange([...ids]);
            }
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
            onBusy?.(false);
          }
        }}
      />
      <button
        type="button"
        className="mx-outline"
        disabled={busy || value.length >= 5}
        onClick={() => picker.current?.click()}
      >
        <Icon name="plus" size={17} />
        {busy ? "در حال ارسال عکس..." : "افزودن عکس"}
      </button>
      {error && (
        <p className="mx-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
