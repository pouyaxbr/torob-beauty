"use client";

import { useState, type FormEvent } from "react";

type Service = { name: string; durationMinutes?: number; duration?: number; price?: number | null; sourcePrice?: number };
type Result = {
  error?: string;
  name?: string;
  source?: string;
  availability?: "verified" | "unknown";
  coverage?: { dates: string[] };
  services?: Service[];
  appointments?: { date: string; time: string; price: number | null }[];
  calendar?: {
    note: string;
    staff: { name: string; services: Service[]; calendar: { date: string;
      workingHours: { start: string; end: string }[];
      reserved: { start: string; duration: number }[] }[] }[];
  };
};

const number = new Intl.NumberFormat("fa-IR");
const display = (amount: number | null | undefined) => amount == null ? "—" : number.format(amount);

function ServiceTable({ rows, raw = false }: { rows: Service[]; raw?: boolean }) {
  return <div className="crawler-table"><table>
    <thead><tr><th>خدمت</th><th>مدت (دقیقه)</th><th>{raw ? "مبلغ خام منبع" : "مبلغ (تومان)"}</th></tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}><td>{row.name}</td>
      <td>{display(row.durationMinutes ?? row.duration)}</td><td>{display(raw ? row.sourcePrice : row.price)}</td></tr>)}</tbody>
  </table></div>;
}

export default function CrawlerLab({ sources }: { sources: string[] }) {
  const [url, setUrl] = useState("");
  const [date, setDate] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const json = result ? JSON.stringify(result, null, 2) : "";

  async function inspect(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/crawler-inspect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, date }),
      });
      setResult(await response.json());
    } catch {
      setResult({ error: "ارتباط برقرار نشد." });
    } finally { setPending(false); }
  }

  return <main className="crawler-lab">
    <h1>آزمایشگاه کراول ترب بیوتی</h1>
    <p>لینک مستقیم رزرو بهترین ورودی برای بررسی نوبت‌هاست. لینک اصلی لویی هم کافی است چون تقویم آن به تیک‌تایم وصل است.
      این ابزار شش منبع بخش نمونه‌ها را می‌شناسد و نتیجهٔ آزمایش را در نتایج جستجو منتشر نمی‌کند.</p>
    <form onSubmit={inspect}>
      <label htmlFor="crawler-url">نشانی صفحه</label>
      <input id="crawler-url" type="url" required dir="ltr" value={url} onChange={event => setUrl(event.target.value)} />
      <label htmlFor="crawler-source">نمونه‌های پشتیبانی‌شده</label>
      <select value={sources.includes(url) ? url : ""} id="crawler-source" onChange={event => setUrl(event.target.value)}>
        <option value="">انتخاب نمونه</option>
        {sources.map(source => <option key={source} value={source}>{source}</option>)}
      </select>
      <label htmlFor="crawler-date">شروع بررسی تقویم لویی (میلادی، پیش‌فرض امروز)</label>
      <input id="crawler-date" type="date" dir="ltr" value={date} onChange={event => setDate(event.target.value)} />
      <button className="primary-button" disabled={pending}>{pending ? "در حال بررسی…" : "بررسی لینک"}</button>
    </form>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.name && <section>
      <h2>{result.name}</h2>
      <a href={result.source} target="_blank" rel="noreferrer">مشاهدهٔ منبع</a>
      {result.availability === "verified"
        ? <p>{number.format(result.coverage?.dates.length ?? 0)} روز بررسی شد. ساعت‌های آزاد در جدول می‌آیند.</p>
        : <p>نوبت آزاد از این صفحه قابل تأیید نبود.</p>}
      {result.services?.length ? <ServiceTable rows={result.services} /> : null}
      {result.appointments?.length ? <div className="crawler-table"><table>
        <thead><tr><th>تاریخ</th><th>ساعت</th><th>مبلغ (تومان)</th></tr></thead>
        <tbody>{result.appointments.map((slot, index) => <tr key={index}>
          <td dir="ltr">{slot.date}</td><td>{slot.time}</td><td>{display(slot.price)}</td>
        </tr>)}</tbody></table></div> : null}
      {result.calendar && <><p>{result.calendar.note}</p>{result.calendar.staff.map((staff, index) => <section key={index}>
        <h3>{staff.name}</h3>
        <ServiceTable rows={staff.services} raw />
        <div className="crawler-table"><table><thead><tr><th>تاریخ</th><th>ساعت کاری</th><th>ساعت‌های رزروشده</th></tr></thead>
          <tbody>{staff.calendar.map(day => <tr key={day.date}>
            <td dir="ltr">{day.date}</td>
            <td>{day.workingHours.map(window => window.start.slice(0, 5) + " تا " + window.end.slice(0, 5)).join("، ") || "—"}</td>
            <td>{day.reserved.map(slot => slot.start.slice(0, 5)).join("، ") || "—"}</td>
          </tr>)}</tbody>
        </table></div>
      </section>)}</>}
    </section>}
    {result && <details>
      <summary>خروجی JSON</summary>
      <a className="text-button" href={"data:application/json;charset=utf-8," + encodeURIComponent(json)} download="crawler-result.json">دانلود JSON</a>
      <pre dir="ltr">{json}</pre>
    </details>}
  </main>;
}
