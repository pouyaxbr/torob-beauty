import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BeautyVenue } from "../../../lib/beauty/demo";
import { shortlistedBeautyVenues } from "../../../lib/beauty-crawler/shortlist";
import { serviceUrl } from "../../../lib/service-url";
import { json } from "../../../lib/integration";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const local = process.env.NODE_ENV === "development";
  const research = new URL(request.url).searchParams.get("view") === "research";
  const base = process.env.INVENTORY_SERVICE_URL;
  const key = process.env.INVENTORY_SERVICE_KEY;
  const pilot = local || process.env.REFERRAL_LIVE_CATALOG === "1";

  async function readService(path: string) {
    if (!base || !key) return null;
    return fetch(serviceUrl(path, base), { headers: { authorization: `Bearer ${key}` },
      cache: "no-store", signal: AbortSignal.timeout(6000) });
  }

  if ((local && !research) || process.env.VERCEL_ENV === "production" || pilot && !research) {
    let venues = shortlistedBeautyVenues();
    if (local) {
      try {
        const snapshot: Record<string, { venue?: BeautyVenue }> = JSON.parse(await readFile(join(process.cwd(), "work/referrals/catalog.json"), "utf8"));
        venues = venues.map(venue => {
          const observed = venue.source?.id ? snapshot[venue.source.id]?.venue : undefined;
          if (venue.source?.id === "goodiflow" && !observed?.source?.coverage?.dates.length) return venue;
          return observed ?? venue;
        });
      } catch { /* The shortlist remains available. */ }
    }
    let referralPilot = null;
    if (pilot) {
      try {
        const response = await readService("/referral-catalog");
        if (response?.ok) {
          const saved = await response.json() as { venue: BeautyVenue | null; report: unknown };
          if (saved.venue?.id === "shortlist-goodiflow") venues = venues.map(venue =>
            venue.id === saved.venue!.id && (
              !venue.source?.observedAt || Date.parse(saved.venue!.source?.observedAt ?? "") >= Date.parse(venue.source.observedAt)
            ) ? saved.venue! : venue);
          referralPilot = saved.report;
        }
      } catch { /* Serve the selected links if the read service is unavailable. */ }
    }
    return json({ venues, ...(pilot ? { referralPilot } : {}) });
  }
  try {
    const response = await readService("/beauty-catalog");
    return response ? json(await response.json(), response.status) : json({ venues: [], error: "catalog_not_configured" }, 503);
  } catch { return json({ venues: [], error: "catalog_unavailable" }, 503); }
}
