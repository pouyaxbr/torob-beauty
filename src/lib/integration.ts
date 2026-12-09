import { neon } from "@neondatabase/serverless";
import { timingSafeEqual } from "node:crypto";

export function mode() {
  const value = process.env.SITE_MODE;
  if (value === "mixin") return value;
  if (value === "beauty" || value === "sport" || value === undefined) return "beauty";
  throw new Error("SITE_MODE must be beauty or mixin");
}

export function allowed(request: Request, key: "INTEGRATION_SECRET" | "DEMO_ADMIN_KEY" | "INVENTORY_SERVICE_KEY" | "CRON_SECRET") {
  const expected = process.env[key];
  const provided = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!expected || expected.length < 24 || !provided) return false;
  const a = Buffer.from(expected), b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

// Only the Mixin deployment receives database credentials.
export async function database(operation: "slots" | "reserve" | "availability", params: unknown[] = []) {
  if (mode() !== "mixin") throw new Error("Database belongs to the Mixin simulator");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Database configuration is missing");
  const sql = neon(url);
  if (operation === "slots") return sql.query("select id,title,starts_at,available,updated_at from public.probe_slots order by starts_at");
  const query = operation === "reserve"
    ? "select public.probe_reserve($1::uuid, $2::uuid) as result"
    : "select public.probe_set_available($1::uuid, $2::boolean) as result";
  const rows = await sql.query(query, params);
  return rows[0].result;
}

export async function mixin(path: string, init: RequestInit = {}) {
  const base = process.env.MIXIN_BASE_URL;
  const key = process.env.INTEGRATION_SECRET;
  if (!base || !key) throw new Error("Mixin connection is missing");
  return fetch(new URL(path, base), {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  });
}
