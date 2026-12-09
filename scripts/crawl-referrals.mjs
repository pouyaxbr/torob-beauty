import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import {
  applyReferralObservation, enrichReferralAddress, fetchReferralObservation, hasReferralEvidence, inspectReferralPage,
  parseReferralPage, referralIds, referralObservedDays, referralPages, selectedReferral,
} from "../src/lib/beauty-crawler/referrals.ts";

const args = process.argv.slice(2);
const value = key => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
const only = value("--only");
if (args.includes("--only") && !referralIds.includes(only)) throw Error("Pick a known referral ID.");
const url = value("--url"), file = value("--file");
if (args.includes("--url") || args.includes("--file")) {
  const audience = value("--audience");
  if (!(url || file) || !["men", "women"].includes(audience)) throw Error("Provide --url or --file and --audience men|women.");
  const observation = file
    ? parseReferralPage(null, await readFile(file, "utf8"), audience)
    : await inspectReferralPage(new URL(url), audience);
  console.log(JSON.stringify({ saved: false, availability: observation.coverage ? "verified" : "unknown", ...observation }, null, 2));
} else {
  const output = "work/referrals/catalog.json";
  let previous = {};
  try { previous = JSON.parse(await readFile(output, "utf8")); } catch {}
  const reports = await Promise.all((only ? [only] : referralIds).map(async id => {
    const source = referralPages[id];
    let venue = previous[id]?.venue ?? selectedReferral(id);
    const attemptedAt = new Date().toISOString();
    try {
      const observation = await fetchReferralObservation(id, venue.audiences[0]);
      const observedAt = new Date().toISOString();
      const useful = hasReferralEvidence(observation);
      if (useful) venue = applyReferralObservation(venue, id, observation, observedAt);
      if (args.includes("--geocode")) venue = await enrichReferralAddress(venue, process.env.GEOCODER_BASE_URL || "https://photon.komoot.io");
      return { id, status: useful ? "ok" : "no_public_data", source, attemptedAt, observedAt, pages: observation.pages,
        availability: referralObservedDays(observation) ? "verified" : "unknown",
        days: referralObservedDays(observation), services: observation.services.length,
        pricedServices: observation.services.filter(service => service.price !== null).length,
        appointments: observation.appointments.length, amenities: observation.amenities.length, venue };
    } catch (error) {
      return { id, status: /^(http_\d+|robots_unavailable_or_disallowed)$/.test(error.message) ? error.message : "fetch_or_parse_failed",
        source, attemptedAt, ...(previous[id]?.venue ? { venue: previous[id].venue } : {}) };
    }
  }));
  await mkdir("work/referrals", { recursive: true });
  const next = { ...previous, ...Object.fromEntries(reports.map(row => [row.id, row])) };
  const temporary = output + "." + process.pid + ".tmp";
  await writeFile(temporary, JSON.stringify(next, null, 2));
  await rename(temporary, output);
  console.log(JSON.stringify({ output, reports: reports.map(({ venue, ...row }) => row) }, null, 2));
}
