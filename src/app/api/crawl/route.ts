import { allowed, json } from "../../../lib/integration";
import { serviceUrl } from "../../../lib/service-url";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (process.env.SITE_MODE !== "mixin") return new Response(null, { status: 204 });
  if (!allowed(request, "CRON_SECRET")) return json({ error: "unauthorized" }, 401);
  const base = process.env.INVENTORY_SERVICE_URL;
  const key = process.env.INVENTORY_SERVICE_KEY;
  if (!base || !key) return json({ error: "not_configured" }, 503);
  const call = (path: string, timeout: number) => fetch(serviceUrl(path, base), {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  const [crawl, webhook, referrals] = await Promise.allSettled([
    call("/beauty-crawl", 55000),
    process.env.MIXIN_WEBHOOK_URL ? call("/inventory-webhook-deliver", 10000) : undefined,
    process.env.REFERRAL_LIVE_CATALOG === "1" ? call("/referral-crawl", 55000) : undefined,
  ]);
  if (crawl.status === "rejected") return json({ error: "crawl_failed" }, 503);
  try {
    const result = await crawl.value.json();
    const delivery = webhook.status === "fulfilled" && webhook.value?.ok ? await webhook.value.json() : { delivery: "unavailable" };
    const catalog = referrals.status === "fulfilled" && referrals.value?.ok ? await referrals.value.json() : { status: "unavailable" };
    return json({ ...result,
      ...(process.env.MIXIN_WEBHOOK_URL ? { inventoryWebhook: delivery.delivery } : {}),
      ...(process.env.REFERRAL_LIVE_CATALOG === "1" ? { referrals: catalog.status } : {}),
    }, crawl.value.status);
  } catch {
    return json({ error: "crawl_failed" }, 503);
  }
}
