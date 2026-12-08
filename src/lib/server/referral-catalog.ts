import { randomUUID } from "node:crypto";
import type { BeautyVenue } from "../beauty/demo.ts";
import { applyReferralObservation, fetchReferralObservation, selectedReferral } from "../beauty-crawler/referrals.ts";
import type { Database } from "./database.ts";

const sourceId = "goodiflow";
type Report = { status: "ok" | "error"; attemptedAt: string; observedAt?: string; days?: number; appointments?: number; reason?: string };

export async function createReferralCatalog(db: Database, fetchObservation = fetchReferralObservation, clock = Date.now) {
  await db.exec(`
    create table if not exists beauty_referral_pilot (
      id text primary key, venue jsonb, report jsonb, lease_token text,
      lease_until timestamptz not null default '1970-01-01',
      next_run timestamptz not null default '1970-01-01'
    );
    insert into beauty_referral_pilot (id) values ('goodiflow') on conflict do nothing;
  `);

  async function read() {
    const { rows } = await db.query<{venue: BeautyVenue | null; report: Report | null}>(
      "select venue, report from beauty_referral_pilot where id=$1", [sourceId]);
    return rows[0];
  }

  async function run() {
    const token = randomUUID();
    const attemptedAt = new Date(clock()).toISOString();
    const { rows } = await db.query(
      `update beauty_referral_pilot set lease_token=$2, lease_until=$3::timestamptz + interval '1 minute',
        next_run=$3::timestamptz + interval '15 minutes'
        where id=$1 and lease_until <= $3::timestamptz and next_run <= $3::timestamptz returning id`,
      [sourceId, token, attemptedAt]);
    if (!rows.length) return { status: "skipped" as const, reason: "running_or_cooldown" };

    let report: Report;
    let venue: BeautyVenue | null = null;
    try {
      const selected = selectedReferral(sourceId);
      if (!selected) throw Error("salon_not_configured");
      const observation = await fetchObservation(sourceId, selected.audiences[0]);
      if (!observation.coverage?.dates.length) throw Error("availability_not_verified");
      const observedAt = new Date(clock()).toISOString();
      venue = applyReferralObservation(selected, sourceId, observation, observedAt);
      report = { status: "ok", attemptedAt, observedAt, days: observation.coverage.dates.length, appointments: observation.appointments.length };
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : "";
      const reason = /^(http_\d+|robots_unavailable_or_disallowed|availability_not_verified|salon_not_configured|response_too_large|empty_response)$/.test(message)
        ? message : "fetch_or_parse_failed";
      report = { status: "error", attemptedAt, reason };
    }
    await db.query(`update beauty_referral_pilot set venue=coalesce($3::jsonb,venue), report=$4::jsonb,
      lease_token=null, lease_until='1970-01-01' where id=$1 and lease_token=$2`,
      [sourceId, token, venue ? JSON.stringify(venue) : null, JSON.stringify(report)]);
    return report;
  }

  return { read, run };
}
