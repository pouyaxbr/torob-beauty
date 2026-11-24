import { timingSafeEqual } from "node:crypto";

export function mode() {
  const value = process.env.SITE_MODE;
  if (value !== "sport" && value !== "mixin") throw new Error("SITE_MODE must be sport or mixin");
  return value;
}

export function allowed(request: Request, key: "INTEGRATION_SECRET" | "DEMO_ADMIN_KEY") {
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
export async function database(path: string, init: RequestInit = {}) {
  if (mode() !== "mixin") throw new Error("Database belongs to the Mixin simulator");
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("Database configuration is missing");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
    headers: { apikey: key, "Content-Type": "application/json", ...init.headers },
  });
  // Do not return upstream errors or credentials to browsers.
  if (!response.ok) throw new Error("Database request failed");
  return response.json();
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
