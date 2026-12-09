import { beautyProductGroups } from "../../../lib/beauty/products";
import { categories, type Audience } from "../../../lib/beauty/catalog";
import { parseTorobProducts } from "../../../lib/beauty-crawler/torob-products";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const category = categories.find(item => item.id === params.get("beauty"));
  const audience = (params.get("audience") || "women") as Audience;
  const group = category && (audience === "women" || audience === "men")
    ? beautyProductGroups(category.id, audience).find(item => item.id === params.get("category"))
    : undefined;
  if (!group) return Response.json({ error: "درخواست نامعتبر است." }, { status: 400 });

  const source = "https://torob.com/search/?query=" + encodeURIComponent(group.query);
  try {
    const response = await fetch(source, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("catalog unavailable");
    return Response.json({ products: parseTorobProducts(await response.text()), source },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=900" } });
  } catch {
    return Response.json({ error: "محصولات ترب فعلا در دسترس نیستند.", source }, { status: 502 });
  }
}
