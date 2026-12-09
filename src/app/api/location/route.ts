import { NextRequest, NextResponse } from "next/server";
import { shortAddress, validCoordinate } from "../../../lib/booking/location";
import { neighborhoodAt } from "../../../lib/booking/neighborhoods";
export const runtime = "nodejs";
const cache = new Map<string, { address: string; expires: number }>();
let lastRequest = 0;
export async function GET(request: NextRequest) {
  const point: [number, number] = [
    Number(request.nextUrl.searchParams.get("lat")),
    Number(request.nextUrl.searchParams.get("lng")),
  ];
  if (!validCoordinate(point))
    return NextResponse.json(
      { error: "موقعیت را داخل محدوده تهران انتخاب کن." },
      { status: 400 },
    );
  const key = point.map((n) => n.toFixed(6)).join(",");
  const neighborhood = neighborhoodAt(point);
  const saved = cache.get(key);
  if (saved && saved.expires > Date.now())
    return NextResponse.json({ address: saved.address });
  if (Date.now() - lastRequest < 1100)
    return NextResponse.json(
      { error: "چند لحظه بعد دوباره تلاش کن یا نشانی را بنویس." },
      { status: 429 },
    );
  lastRequest = Date.now();
  try {
    const base = process.env.GEOCODER_BASE_URL || "https://photon.komoot.io";
    const url = new URL("reverse", base.endsWith("/") ? base : base + "/");
    url.searchParams.set("lat", String(point[0]));
    url.searchParams.set("lon", String(point[1]));
    url.searchParams.set("layer", "street");
    url.searchParams.set("radius", "0.3");
    url.searchParams.set("limit", "1");
    const response = await fetch(url, {
      headers: { "user-agent": "TorobBookingDemo/0.1", "accept-language": "fa" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) throw Error();
    const value = await response.json();
    const properties = value.features?.[0]?.properties;
    if (!properties) throw Error();
    const address = shortAddress(properties, neighborhood);
    if (address === "تهران") throw Error();
    if (cache.size >= 256) cache.delete(cache.keys().next().value!);
    cache.set(key, { address, expires: Date.now() + 86400000 });
    return NextResponse.json({ address });
  } catch {
    // Keep the verified local neighborhood even if the street service is down.
    if (neighborhood)
      return NextResponse.json({
        address: shortAddress({}, neighborhood),
        warning: "نام خیابان دریافت نشد؛ می توانی به نشانی اضافه کنی.",
      });
    return NextResponse.json(
      { error: "نشانی از نقشه دریافت نشد؛ می توانی خودت بنویسی." },
      { status: 502 },
    );
  }
}
