import { randomUUID } from "node:crypto";
import type { BeautyVenue } from "../beauty/demo.ts";
import {
  applyReferralObservation, fetchReferralObservation, hasReferralEvidence, referralIds, referralObservedDays, referralPages, selectedReferral,
  type ReferralId,
} from "../beauty-crawler/referrals.ts";
import type { Database } from "./database.ts";

type Report = {
  status: "ok" | "error";
  attemptedAt: string;
  observedAt?: string;
  days?: number;
  appointments?: number;
  services?: number;
  pricedServices?: number;
  availability?: "verified" | "unknown";
  pages?: string[];
  reason?: string;
};
type Saved = { id: ReferralId; venue: BeautyVenue | null; report: Report | null };

export async function createReferralCatalog(db: Database, fetchObservation = fetchReferralObservation, clock = Date.now) {
  await db.exec(`
    create table if not exists beauty_referral_pilot (
      id text primary key, venue jsonb, report jsonb, lease_token text,
      lease_until timestamptz not null default '1970-01-01',
      next_run timestamptz not null default '1970-01-01'
    );
  `);
  await db.query("insert into beauty_referral_pilot (id) select unnest($1::text[]) on conflict do nothing", [referralIds]);

  async function read() {
    const { rows } = await db.query<Saved>(
      "select id, venue, report from beauty_referral_pilot where id=any($1::text[]) order by id", [referralIds],
    );
    return rows;
  }

  async function runOne(id: ReferralId) {
    const token = randomUUID();
    const attemptedAt = new Date(clock()).toISOString();
    const { rows: [claimed] } = await db.query<{ venue: BeautyVenue | null }>(
      `update beauty_referral_pilot set lease_token=$2, lease_until=$3::timestamptz + interval '1 minute',
        next_run=$3::timestamptz + interval '15 minutes'
        where id=$1 and lease_until <= $3::timestamptz and next_run <= $3::timestamptz returning venue`,
      [id, token, attemptedAt]);
    if (!claimed) return { id, status: "skipped" as const, reason: "running_or_cooldown" };

    let report: Report;
    let venue: BeautyVenue | null = null;
    try {
      const selected = claimed.venue ?? selectedReferral(id);
      if (!selected) throw Error("salon_not_configured");
      const observation = await fetchObservation(id, selected.audiences[0]);
      const observedAt = new Date(clock()).toISOString();
      const useful = hasReferralEvidence(observation);
      if (useful) venue = applyReferralObservation(selected, id, observation, observedAt);
      report = {
        status: "ok", attemptedAt, observedAt, days: referralObservedDays(observation),
        appointments: observation.appointments.length, services: observation.services.length,
        pricedServices: observation.services.filter(service => service.price !== null).length,
        availability: referralObservedDays(observation) ? "verified" : "unknown",
        pages: observation.pages ?? [referralPages[id]],
        ...(!useful ? { reason: "no_mapped_public_data" } : {}),
      };
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : "";
      const reason = /^(http_\d+|robots_unavailable_or_disallowed|salon_not_configured|response_too_large|empty_response)$/.test(message)
        ? message : "fetch_or_parse_failed";
      report = { status: "error", attemptedAt, reason };
    }
    await db.query(`update beauty_referral_pilot set venue=coalesce($3::jsonb,venue), report=$4::jsonb,
      lease_token=null, lease_until='1970-01-01' where id=$1 and lease_token=$2`,
      [id, token, venue ? JSON.stringify(venue) : null, JSON.stringify(report)]);
    return { id, ...report };
  }

  async function run() {
    const reports = await Promise.all(referralIds.map(runOne));
    const status = reports.every(report => report.status === "skipped") ? "skipped"
      : reports.some(report => report.status === "error") ? "error" : "ok";
    return { status, reports };
  }
  return { read, run, runOne };
}
