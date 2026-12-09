import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BeautyVenue } from "../../../lib/beauty/demo";
import { shortlistedBeautyVenues } from "../../../lib/beauty-crawler/shortlist";
import { serviceUrl } from "../../../lib/service-url";
import { newerReferral } from "../../../lib/beauty-crawler/referrals";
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
        venues = venues.map(venue => newerReferral(venue, venue.source?.id ? snapshot[venue.source.id]?.venue : undefined));
      } catch { /* The shortlist remains available. */ }
    }
    if (pilot) {
      try {
        const response = await readService("/referral-catalog");
        if (response?.ok) {
          const saved = await response.json() as { id: string; venue: BeautyVenue | null }[];
          if (Array.isArray(saved)) {
            const byId = new Map(saved.map(row => [row.id, row.venue]));
            venues = venues.map(venue => newerReferral(venue, byId.get(venue.source?.id ?? "")));
          }
        }
      } catch { /* Serve the selected links if the read service is unavailable. */ }
    }
    return json({ venues });
  }
  try {
    const response = await readService("/beauty-catalog");
    return response ? json(await response.json(), response.status) : json({ venues: [], error: "catalog_not_configured" }, 503);
  } catch { return json({ venues: [], error: "catalog_unavailable" }, 503); }
}
