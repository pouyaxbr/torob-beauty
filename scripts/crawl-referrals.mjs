import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { applyReferralObservation, enrichReferralAddress, fetchReferralObservation, referralPages, selectedReferral } from "../src/lib/beauty-crawler/referrals.ts";

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : "";
if (args.includes("--only") && (!only || !Object.hasOwn(referralPages, only))) throw Error("Pick a known referral ID.");
const ids = only ? [only] : Object.keys(referralPages);
const reports = [];
for (const id of ids) {
  const url = new URL(referralPages[id]);
  let venue = selectedReferral(id);
  const observedAt = new Date().toISOString();
  try {
    const observation = await fetchReferralObservation(id, venue.audiences[0]);
    venue = applyReferralObservation(venue, id, observation, observedAt);
    if (args.includes("--geocode")) venue = await enrichReferralAddress(venue, process.env.GEOCODER_BASE_URL || "https://photon.komoot.io");
    reports.push({id,status:observation.services.length || observation.appointments.length || observation.amenities.length ? "ok" : "no_public_data",observedAt,
      source:url.href, services:observation.services.length, appointments:observation.appointments.length,
      amenities:observation.amenities.length, venue});
  } catch (error) {
    reports.push({id,status:/^(http_\d+|robots_unavailable_or_disallowed)$/.test(error.message) ? error.message : "fetch_or_parse_failed",detail:error.message});
  }
}
const output = "work/referrals/catalog.json";
let previous = {};
try { previous = JSON.parse(await readFile(output,"utf8")); } catch {}
await mkdir("work/referrals",{recursive:true});
const next = {...previous,...Object.fromEntries(reports.filter(row => row.venue || !previous[row.id]?.venue).map(row=>[row.id,row]))};
await writeFile(output+".tmp",JSON.stringify(next,null,2));
await rename(output+".tmp",output);
console.log(JSON.stringify({output,reports:reports.map(({venue,...row})=>row)},null,2));
