"use client";

import { useEffect, useRef, useState } from "react";

type Slot = { id: string; title: string; starts_at: string; available: boolean; updated_at: string };

export default function Probe({ mode }: { mode: "beauty" | "mixin" }) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("در حال دریافت اطلاعات");
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState("");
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
  async function checkConcurrency() {
    const slot = slots.find(s => s.available && s.title.includes("همزمان")) ?? slots.find(s => s.available);
    if (!slot) { setTestResult("برای آزمون، سانس آزمایشی آزاد لازم است."); return; }
    setBusy(true);
    setTestResult("در حال ارسال ۸ درخواست همزمان؛ فقط یک رزرو باید ثبت شود.");
    const requests = Array.from({ length: 8 }, () => ({ slotId: slot.id, requestId: crypto.randomUUID() }));
    const send = async (body: {slotId: string; requestId: string}) => {
      const response = await fetch("/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
      });
      return {status: response.status, data: await response.json()};
    };
    try {
      const results = await Promise.all(requests.map(send));
      const winners = results.filter(r => r.status === 200 && r.data.ok);
      const conflicts = results.filter(r => r.status === 409);
      if (winners.length !== 1 || conflicts.length !== 7) throw new Error();
      const winner = results.findIndex(r => r.status === 200 && r.data.ok);
      const retry = await send(requests[winner]);
      if (retry.status !== 200 || retry.data.replayed !== true) throw new Error();
      setTestResult("آزمون موفق: از ۸ درخواست، ۱ رزرو ثبت و ۷ درخواست رد شد. تکرار درخواست موفق، رزرو تازه نساخت.");
    } catch { setTestResult("آزمون کامل تایید نشد؛ وضعیت اتصال، رمز و ظرفیت را بررسی کنید."); }
    finally { await refresh(); setBusy(false); }
  }
  return <>
    <label>رمز تست برای تغییر داده<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} /></label>
    <p role="status">{message}</p>
    <button onClick={() => void refresh()}>بازخوانی</button>
    {mode === "beauty" && <><button disabled={busy || !key} onClick={() => void checkConcurrency()}>آزمون ۸ رزرو همزمان</button><p role="status">{testResult}</p></>}
    <ul>{slots.map(slot => <li key={slot.id}>
      <strong>{slot.title}</strong><span>{new Date(slot.starts_at).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}</span>
      <span>{slot.available ? "آزاد" : "بسته یا رزروشده"}</span>
      <button disabled={busy || !key || (mode === "beauty" && !slot.available)} onClick={() => void act(slot)}>
        {mode === "mixin" ? (slot.available ? "بستن سانس" : "باز کردن سانس آزاد") : "رزرو آزمایشی"}
      </button>
    </li>)}</ul>
  </>;
}
