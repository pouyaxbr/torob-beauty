import { load } from "cheerio";
export const equipmentCategories = {
  racket: "راکت",
  ball: "توپ",
  shoe: "کفش",
  clothing: "لباس",
  accessories: "لوازم جانبی",
} as const;
export type EquipmentCategory = keyof typeof equipmentCategories;
export type EquipmentProduct = {
  id: string;
  title: string;
  url: string;
  image: string;
  priceText: string;
};
// Public HTML adapter for the application demo; replace with an authorized catalog feed in production.
export function parseEquipment(html: string): EquipmentProduct[] {
  const $ = load(html);
  const result: EquipmentProduct[] = [];
  const seen = new Set<string>();
  $("h2").each((_, element) => {
    const heading = $(element);
    const link = heading.closest('a[href^="/p/"]');
    const path = link.attr("href");
    if (!path) return;
    const id = path.split("/")[2];
    if (!id || seen.has(id)) return;
    const card = link.closest('[class*="ProductCard_desktop_card__"]');
    const image = card
      .find('img[src^="https://image.torob.com/"]')
      .first()
      .attr("src");
    const title = heading.text().trim();
    const priceText = link.text().replace(title, "").trim();
    if (!image || !title || !priceText.includes("تومان")) return;
    seen.add(id);
    result.push({
      id,
      title,
      image,
      url: new URL(path, "https://torob.com").href,
      priceText,
    });
  });
  return result.slice(0, 10);
}
