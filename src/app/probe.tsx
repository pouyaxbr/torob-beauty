"use client";

import { useEffect, useRef, useState } from "react";

type Slot = { id: string; title: string; starts_at: string; available: boolean; updated_at: string };

export default function Probe({ mode }: { mode: "sport" | "mixin" }) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("در حال دریافت اطلاعات");
  const [busy, setBusy] = useState(false);
  const pending = useRef<Record<string, string>>({});
  async function refresh() {
    try {
      const result = await fetch("/api/slots", { cache: "no-store" });
      if (!result.ok) throw new Error();
      setSlots(await result.json());
      setMessage("اطلاعات دریافت شد؛ بازخوانی هر ۵ ثانیه");
    } catch { setMessage("اتصال آماده نیست؛ تنظیمات سرویس را بررسی کنید."); }
  }
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, []);
  async function act(slot: Slot) {
    setBusy(true);
    pending.current[slot.id] ??= crypto.randomUUID();
    try {
      const response = await fetch(mode === "mixin" ? "/api/admin/slots" : "/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify(mode === "mixin" ? { slotId: slot.id, available: !slot.available } : { slotId: slot.id, requestId: pending.current[slot.id] }),
      });
      if (response.ok) { delete pending.current[slot.id]; await refresh(); setMessage(mode === "mixin" ? "ظرفیت تغییر کرد." : "رزرو آزمایشی ثبت شد؛ پرداختی انجام نشده است."); }
      else setMessage(response.status === 409 ? "این سانس دیگر آزاد نیست." : "عملیات انجام نشد؛ رمز تست و اتصال را بررسی کنید.");
    } catch { setMessage("پاسخ دریافت نشد؛ پیش از تلاش دوباره، ظرفیت را بازخوانی کنید."); }
    finally { setBusy(false); }
  }
  return <>
    <label>رمز تست برای تغییر داده<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} /></label>
    <p role="status">{message}</p>
    <button onClick={() => void refresh()}>بازخوانی</button>
    <ul>{slots.map(slot => <li key={slot.id}>
      <strong>{slot.title}</strong><span>{new Date(slot.starts_at).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}</span>
      <span>{slot.available ? "آزاد" : "بسته یا رزروشده"}</span>
      <button disabled={busy || !key || (mode === "sport" && !slot.available)} onClick={() => void act(slot)}>
        {mode === "mixin" ? (slot.available ? "بستن سانس" : "باز کردن سانس آزاد") : "رزرو آزمایشی"}
      </button>
    </li>)}</ul>
  </>;
}
