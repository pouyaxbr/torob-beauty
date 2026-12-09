import { fetchReferralObservation, referralPages, selectedReferral, type ReferralId } from "../../../lib/beauty-crawler/referrals";
import { inspectLoooiCalendar } from "../../../lib/beauty-crawler/tiktime";
import { validDate, todayTehran } from "../../../lib/booking/calendar";
import { json } from "../../../lib/integration";

export const runtime = "nodejs";
let lastRequest = 0;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) {
    return json({ error: "درخواست باید از صفحهٔ آزمایشگاه ارسال شود." }, 403);
  }
  const text = await request.text();
  if (text.length > 1500) return json({ error: "درخواست بیش از حد بلند است." }, 413);
  let input;
  try { input = JSON.parse(text); } catch { return json({ error: "درخواست معتبر نیست." }, 400); }
  const url = typeof input?.url === "string" && URL.canParse(input.url) ? new URL(input.url) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password) {
    return json({ error: "نشانی HTTPS یکی از منابع پشتیبانی‌شده را وارد کنید." }, 400);
  }
  const canonical = (value: string) => {
    const link = new URL(value);
    return link.origin + link.pathname.replace(/\/+$/, "");
  };
  const id = (Object.keys(referralPages) as ReferralId[]).find(key => {
    const venue = selectedReferral(key);
    return [referralPages[key], venue?.source?.bookingUrl, ...(key === "loooi" ? ["https://tiktime.me/loooi"] : [])]
      .some(link => link && canonical(link) === canonical(url.href));
  });
  const selected = id && selectedReferral(id);
  if (!id || !selected) return json({ error: "این نشانی در فهرست منابع نیست. یکی از نمونه‌های صفحه را انتخاب کنید." }, 400);
  const date = input.date || todayTehran();
  if (!validDate(date) || date < todayTehran()) return json({ error: "تاریخ امروز یا یکی از روزهای آینده را انتخاب کنید." }, 400);
  if (Date.now() - lastRequest < 5000) return json({ error: "۵ ثانیه تا بررسی بعدی صبر کنید." }, 429);
  lastRequest = Date.now();
  try {
    const calendar = id === "loooi" ? await inspectLoooiCalendar(date) : undefined;
    const observation = id === "loooi" ? null : await fetchReferralObservation(id, selected.audiences[0]);
    return json({ availability: observation?.coverage?.dates.length ? "verified" : "unknown", name: selected.name, input: url.href, source: calendar?.bookingUrl || referralPages[id],
      saved: false, ...(observation ?? { services: [], appointments: [] }), calendar });
  } catch {
    return json({ error: "خواندن منبع در این تلاش موفق نبود. کمی بعد دوباره امتحان کنید." }, 502);
  }
}
