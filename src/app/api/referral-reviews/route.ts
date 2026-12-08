import { json } from "../../../lib/integration";
import { shortlistedBeautyVenues } from "../../../lib/beauty-crawler/shortlist";
import { telephone } from "../../../lib/beauty-crawler/normalize";

export const runtime = "nodejs";

type GooglePlace = {
  id?: string;
  internationalPhoneNumber?: string;
  nationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  attributions?: { provider: string; providerUri?: string }[];
  reviews?: { name?:string; rating?:number; text?:{text?:string}; googleMapsUri?:string; authorAttribution?:{displayName?:string;uri?:string;photoUri?:string} }[];
};

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return json({ status: "unavailable" }, 404);
  const id = new URL(request.url).searchParams.get("id");
  const venue = shortlistedBeautyVenues().find(item => item.id === id && item.connection === "external");
  if (!venue) return json({ status:"not_found" }, 404);
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return json({ status:"not_configured" });
  try {
    const ids: Record<string, string> = JSON.parse(process.env.GOOGLE_PLACES_IDS || "{}");
    let placeId = ids[id!];
    if (!placeId) {
      const expected = telephone(venue.source?.phone);
      if (!expected) return json({status:"unmatched"});
      const search = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method:"POST", cache:"no-store", signal:AbortSignal.timeout(6000),
        headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,
          "X-Goog-FieldMask":"places.id,places.internationalPhoneNumber,places.nationalPhoneNumber"},
        body: JSON.stringify({textQuery: venue.name + " تهران " + expected, languageCode:"fa", pageSize:5}),
      });
      if (!search.ok) return json({status:"unavailable"}, 502);
      const result: {places?:GooglePlace[]} = await search.json();
      const matched = (result.places || []).filter(p =>
        telephone(p.internationalPhoneNumber) === expected || telephone(p.nationalPhoneNumber) === expected);
      if (matched.length !== 1) return json({status:"unmatched"});
      placeId = matched[0].id || "";
    }
    if (!/^[\w-]{10,250}$/.test(placeId)) return json({status:"unmatched"});
    const response = await fetch(new URL("https://places.googleapis.com/v1/places/" + placeId + "?languageCode=fa"), {
      cache:"no-store", signal:AbortSignal.timeout(6000),
      headers:{"X-Goog-Api-Key":key,"X-Goog-FieldMask":"rating,userRatingCount,googleMapsUri,reviews,attributions"},
    });
    if (!response.ok) return json({status:"unavailable"}, 502);
    const place: GooglePlace = await response.json();
    return json({status:"ok", place});
  } catch { return json({status:"unavailable"}, 502); }
}
