import {beautyProductGroups} from "../../../lib/beauty/products";
import type {Audience,BeautyCategory} from "../../../lib/beauty/catalog";
import {
  equipmentCategories,
  parseEquipment,
  type EquipmentCategory,
} from "../../../lib/sport/equipment";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const sport = params.get("sport");
  const beauty=params.get("beauty");
  const audience=params.get("audience") || "women";
  const item=beauty && ["hair","nails","makeup","lashes","skin","spa","medical"].includes(beauty) && ["women","men"].includes(audience) ? beautyProductGroups(beauty as BeautyCategory,audience as Audience).find(p=>p.id===params.get("category")) : null;
  const category = params.get("category");
  if (
    beauty ? !item : ((sport !== "tennis" && sport !== "padel") ||
    !category ||
    !Object.hasOwn(equipmentCategories, category))
  ) {
    return Response.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }
  const query = item?.query ||
    (category === "accessories"
      ? "اورگریپ"
      : category === "clothing"
        ? "تیشرت"
        : equipmentCategories[category as EquipmentCategory]) +
    " " +
    (sport === "tennis" ? "تنیس" : "پدل");
  const source = "https://torob.com/search/?query=" + encodeURIComponent(query);
  try {
    const response = await fetch(source, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("catalog unavailable");
    const products = parseEquipment(await response.text()).filter(
      (product) =>
        !!beauty || !/پینگ[‌ ]?پنگ|روی میز|اسباب[‌ ]?بازی|سگ|گربه|گردنبند|دستبند|النگو/.test(
          product.title,
        ),
    );

    return Response.json(
      {
        products: products.filter(
          (product) =>
            !!beauty || category !== "clothing" ||
            /تنیس|پدل|tennis|padel/i.test(product.title),
        ),
        source,
      },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=900" } },
    );
  } catch {
    return Response.json(
      { error: "محصولات ترب فعلا در دسترس نیستند.", source },
      { status: 502 },
    );
  }
}
