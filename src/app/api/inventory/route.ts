import {serviceUrl} from "../../../lib/service-url";
import { scopedInventory } from "../../../lib/sport/mixin-model";
import { json, allowed } from "../../../lib/integration";
export const runtime = "nodejs";
function canEdit(request: Request) {
  return (
    process.env.LOCAL_DEMO_INVENTORY === "1" &&
    allowed(request, "DEMO_ADMIN_KEY")
  );
}
async function relay(request: Request, write: boolean) {
  const base = process.env.INVENTORY_SERVICE_URL;
  const key = process.env.INVENTORY_SERVICE_KEY;
  if (!base || !key) return json({ error: "اتصال تقویم تنظیم نشده است." }, 503);
  if (write) {
    // Viewing is public; every edit requires the shared demo manager credential.
    if (!canEdit(request))
      return json({ error: "برای ویرایش، رمز پنل آزمایشی را وارد کن." }, 403);
    try {
      const origin = request.headers.get("origin");
      if (!origin || new URL(origin).host !== request.headers.get("host"))
        return json({ error: "درخواست معتبر نیست." }, 403);
    } catch {
      return json({ error: "درخواست معتبر نیست." }, 403);
    }
    if (Number(request.headers.get("content-length")) > 32768)
      return json({ error: "درخواست بیش از حد بزرگ است." }, 413);
  }
  try {
    const body = write ? await request.text() : undefined;
    if (body && Buffer.byteLength(body) > 32768)
      return json({ error: "درخواست بیش از حد بزرگ است." }, 413);
    const response = await fetch(serviceUrl("/inventory", base), {
      method: write ? "PATCH" : "GET",
      body,
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    return json(
      response.ok
        ? {
            ...scopedInventory(result, undefined, canEdit(request)),
            canEdit: canEdit(request),
          }
        : result,
      response.status,
    );
  } catch {
    return json({ error: "ارتباط با تقویم برقرار نشد؛ دوباره تلاش کن." }, 503);
  }
}
export async function GET(request: Request) {
  return relay(request, false);
}
export async function PATCH(request: Request) {
  return relay(request, true);
}
