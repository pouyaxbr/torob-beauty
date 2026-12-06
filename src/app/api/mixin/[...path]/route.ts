import {serviceUrl} from "../../../../lib/service-url";
import { cookies } from "next/headers";
import { json } from "../../../../lib/integration";
export const runtime = "nodejs";
const cookieName = "mixin_demo_session";
async function handler(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const name = path.join("/");
  const allowed: Record<string, string> = {
    register: "register",
    login: "login",
    logout: "logout",
    session: "session",
    onboarding: "onboarding",
    inventory: "owner-inventory",
    site: "site",
    profile: "profile",
    password: "password",
    reviews: "owner-reviews",
    images: "images",
    image: "image",
  };
  if (!allowed[name]) return json({ error: "not_found" }, 404);
  if (request.method !== "GET") {
    try {
      const origin = request.headers.get("origin");
      if (!origin || new URL(origin).host !== request.headers.get("host"))
        return json({ error: "درخواست معتبر نیست." }, 403);
    } catch {
      return json({ error: "درخواست معتبر نیست." }, 403);
    }
  }
  const base = process.env.INVENTORY_SERVICE_URL,
    key = process.env.INVENTORY_SERVICE_KEY;
  if (!base || !key)
    return json({ error: "سرویس مجموعه ها در دسترس نیست." }, 503);
  try {
    const jar = await cookies();
    const url = serviceUrl("/" + allowed[name], base);
    if (name === "site")
      url.searchParams.set(
        "slug",
        new URL(request.url).searchParams.get("slug") || "",
      );
    if (name === "image")
      url.searchParams.set(
        "id",
        new URL(request.url).searchParams.get("id") || "",
      );
    const body = request.method === "GET" ? undefined : await request.text();
    if (body && Buffer.byteLength(body) > (name === "images" ? 3000000 : 32768))
      return json({ error: "درخواست بیش از حد بزرگ است." }, 413);
    const response = await fetch(url, {
      method: request.method,
      body,
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        "x-mixin-session": jar.get(cookieName)?.value || "",
        "x-client-address":
          request.headers.get("x-forwarded-for")?.split(",")[0] || "local",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (name === "image" && response.ok)
      return new Response(Buffer.from(result.data, "base64"), {
        headers: {
          "content-type": result.mime,
          "x-content-type-options": "nosniff",
          "cache-control": "private, max-age=300",
        },
      });
    if (response.ok && result.token) {
      jar.set(cookieName, result.token, {
        httpOnly: true,
        sameSite: "lax",
        secure:
          new URL(request.url).protocol === "https:" ||
          request.headers.get("x-forwarded-proto") === "https",
        path: "/",
        maxAge: 604800,
      });
      delete result.token;
    }
    if (name === "logout" && response.ok) jar.delete(cookieName);
    return json(result, response.status);
  } catch {
    return json({ error: "ارتباط برقرار نشد؛ دوباره تلاش کن." }, 503);
  }
}
export const GET = handler;
export const POST = handler;
export const PATCH = handler;
