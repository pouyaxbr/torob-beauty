export const nailBookingServices = ["gel-manicure", "gel-pedicure"] as const;

export const nailExtraTemplates = [
  { id: "wet-pedicure", label: "کف‌سابی و پدیکور خیس", unit: "session", scope: "feet" },
  { id: "reshape", label: "تغییر فرم", unit: "session", scope: "both" },
  { id: "polygel-repair", label: "ترمیم شکستگی با پلی‌ژل", unit: "each", scope: "both" },
  { id: "acrylic-repair", label: "ترمیم شکستگی با پودر", unit: "each", scope: "both" },
  { id: "targeted-care", label: "درمان موضعی", unit: "each", scope: "both" },
  { id: "overlay", label: "تقویت با لمینت", unit: "session", scope: "both" },
  { id: "french", label: "فرنچ", unit: "each", scope: "both" },
  { id: "chrome", label: "کروم", unit: "each", scope: "both" },
  { id: "simple-art", label: "طراحی ساده", unit: "each", scope: "both" },
  { id: "special-art", label: "طراحی ویژه", unit: "each", scope: "both" },
] as const;

export type NailExtraConfig = { id: string; serviceId: string; price: number; name?: string; unit?: "each" | "session" };
export type NailExtraRequest = { id: string; quantity: number };
export type NailExtraLine = {
  id: string; name: string; unit: "each" | "session"; price: number; quantity: number;
};

export function nailTemplatesFor(serviceId?: string | null) {
  if (serviceId !== "gel-manicure" && serviceId !== "gel-pedicure") return [];
  const scope = serviceId === "gel-manicure" ? "hands" : "feet";
  return nailExtraTemplates.filter(item => item.scope === "both" || item.scope === scope);
}

const canonicalId = (id: string) => id === "foot-scrub" ? "wet-pedicure" : id;
const custom = (id: unknown): id is string => typeof id === "string" && /^custom-[a-f0-9-]{36}$/.test(id);

export function nailOptionsFor(config: NailExtraConfig[] | undefined, serviceId?: string | null) {
  const options = (config ?? []).filter(option => option.serviceId === serviceId);
  const templates = nailTemplatesFor(serviceId).flatMap(template => {
    const item = options.find(option => option.id === template.id) ??
      options.find(option => canonicalId(option.id) === template.id);
    return item ? [{ id:template.id, serviceId:item.serviceId, price:item.price, name:template.label as string, unit:template.unit }] : [];
  });
  return [...templates, ...options.flatMap(item => custom(item.id) && item.name ? [{
    id:item.id,serviceId:item.serviceId,price:item.price,name:item.name,unit:item.unit ?? "session",
  }] : [])];
}

export function reservationExtraOptions(
  config: NailExtraConfig[] | undefined,
  serviceId: string,
  previous: NailExtraLine[],
) {
  const options = nailOptionsFor(config, serviceId).map(option => ({
    ...option,
    price: previous.find(line => line.id === option.id)?.price ?? option.price,
    capacity: option.unit === "each" ? 10 : 1,
  }));
  for (const line of previous) {
    if (!options.some(option => option.id === line.id)) {
      options.push({ ...line, serviceId, capacity: line.quantity });
    }
  }
  return options;
}

export function validateNailExtras(input: unknown, serviceIds: string[]): NailExtraConfig[] {
  if (input === undefined) return [];
  if (!Array.isArray(input) || input.length > 1000) throw Error("افزودنی‌های خدمات معتبر نیستند.");
  const validated: NailExtraConfig[] = [];
  const keys = new Set<string>();
  for (const item of input) {
    if (!item || typeof item.id !== "string" || !serviceIds.includes(item.serviceId) ||
        !Number.isSafeInteger(item.price) || item.price < 0 || item.price > 100000000) {
      throw Error("خدمت و مبلغ افزودنی را بررسی کن.");
    }
    const id = canonicalId(item.id);
    const key = item.serviceId + "/" + id;
    // The old two foot options are now one. Prefer the saved wet-pedicure price.
    if (item.id === "foot-scrub" && input.some(option=>option?.id==="wet-pedicure"&&option.serviceId===item.serviceId)) continue;
    if (keys.has(key)) throw Error("افزودنی تکراری است.");
    keys.add(key);
    if (custom(id)) {
      const name = typeof item.name === "string" ? item.name.trim() : "";
      if (name.length < 2 || name.length > 60 || !(item.unit==="session" || (item.unit==="each" && nailTemplatesFor(item.serviceId).length>0))) throw Error("نام و واحد افزودنی را بررسی کن.");
      validated.push({id,serviceId:item.serviceId,price:item.price,name,unit:item.unit});
    } else {
      if (!nailTemplatesFor(item.serviceId).some(template => template.id === id)) throw Error("افزودنی برای این خدمت در دسترس نیست.");
      validated.push({id,serviceId:item.serviceId,price:item.price});
    }
  }
  return validated;
}

export function quoteNailExtras(config: NailExtraConfig[] | undefined, serviceId: string, input: unknown): NailExtraLine[] {
  if (input === undefined) return [];
  const options = nailOptionsFor(config, serviceId);
  if (!Array.isArray(input) || input.length > options.length || new Set(input.map(item => canonicalId(item?.id))).size !== input.length) {
    throw Error("افزودنی‌های این نوبت را دوباره انتخاب کن.");
  }
  return input.map(item => {
    const option = options.find(candidate => candidate.id === canonicalId(item?.id));
    if (!option || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > (option.unit === "each" ? 10 : 1)) {
      throw Error("افزودنی یا تعداد آن برای این خدمت معتبر نیست.");
    }
    const { id, name, unit, price } = option;
    return { id, name, unit, price, quantity: item.quantity };
  });
}

export function nailExtraPrice(lines: NailExtraLine[]) {
  return lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function nailExtraRequests(configured: { id: string }[], values: Record<string, number>): NailExtraRequest[] {
  return configured.flatMap(({ id }) => values[id] ? [{ id, quantity:values[id] }] : []);
}
