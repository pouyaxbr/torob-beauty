export type Audience = "women" | "men";
export type BeautyCategory =
  | "hair"
  | "nails"
  | "makeup"
  | "lashes"
  | "skin"
  | "spa"
  | "medical";
export type BeautySelection = {
  audience: Audience | null;
  category: BeautyCategory | null;
  serviceId: string | null;
  date: string;
};
export const audiences = [
  { id: "women", label: "بانوان", icon: "female" },
  { id: "men", label: "آقایان", icon: "male" },
] as const;
export const categories = [
  { id: "hair", label: "مو و پیرایش", icon: "hair", active: true },
  { id: "nails", label: "ناخن", icon: "nails", active: true },
  { id: "makeup", label: "آرایش و میکاپ", icon: "makeup", active: true },
  { id: "lashes", label: "مژه و ابرو", icon: "eye", active: true },
  { id: "skin", label: "مراقبت از پوست", icon: "skin", active: true },
  { id: "spa", label: "ماساژ و اسپا", icon: "massage", active: false },
  { id: "medical", label: "زیبایی پزشکی", icon: "sparkles", active: false },
] as const;
type Service = {
  id: string;
  category: BeautyCategory;
  label: string;
  audiences: Audience[];
  labelsByAudience?: Partial<Record<Audience, string>>;
  legacy?: boolean;
};
export const services: Service[] = [
  { id:"full-grooming", category:"hair", label:"اصلاح کامل (مو و ریش)", audiences:["men"] },
  {
    id: "haircut",
    category: "hair",
    label: "کوتاهی مو",
    labelsByAudience: { men: "اصلاح مو" },
    audiences: ["women", "men"],
  },
  {
    id: "beard",
    category: "hair",
    label: "اصلاح ریش",
    audiences: ["men"],
  },
  {
    id: "color",
    category: "hair",
    label: "رنگ مو",
    audiences: ["women", "men"],
  },
  {
    id: "blowdry",
    category: "hair",
    label: "براشینگ و حالت دادن مو",
    audiences: ["women", "men"],
  },
  { id:"hair-styling", category:"hair", label:"حالت‌دهی مو", audiences:["men"] },
  { id: "groom", category: "hair", label: "خدمات داماد", audiences: ["men"] },
  { id: "updo", category: "hair", label: "شینیون", audiences: ["women"] },
  { id: "root-color", category: "hair", label: "رنگ ریشه", audiences: ["women", "men"] },
  { id: "hair-lightening", category: "hair", label: "دکلره و لایت مو", audiences: ["women", "men"] },
  { id: "hair-braids", category: "hair", label: "بافت مو", audiences: ["women"] },
  { id: "hair-straighten", category: "hair", label: "صافی و کراتین مو", audiences: ["women", "men"] },
  { id: "hair-treatment", category: "hair", label: "احیا و مراقبت مو", audiences: ["women", "men"] },
  { id: "hair-perm", category: "hair", label: "فر دائم مو", audiences: ["women", "men"] },
  { id: "hair-extension", category: "hair", label: "اکستنشن مو", audiences: ["women"] },
  { id: "hair-extension-removal", category: "hair", label: "ریموو اکستنشن مو", audiences: ["women"] },
  { id: "manicure", category: "nails", label: "مانیکور", audiences: ["women"], legacy: true, },
  { id: "pedicure", category: "nails", label: "پدیکور", audiences: ["women"], legacy: true, },
  {
    id: "nail-extension",
    category: "nails",
    label: "کاشت ناخن",
    audiences: ["women"], legacy: true,
  },
  {
    id: "nail-refill",
    category: "nails",
    label: "ترمیم کاشت ناخن",
    audiences: ["women"], legacy: true,
  },
  { id:"gel-manicure", category:"nails", label:"ژلیش دست و مانیکور", audiences:["women"] },
  { id:"gel-polish-hands", category:"nails", label:"ژلیش دست", audiences:["women"], legacy:true },
  { id:"gel-pedicure", category:"nails", label:"ژلیش پا و پدیکور", audiences:["women"] },
  { id:"gel-polish-feet", category:"nails", label:"ژلیش پا", audiences:["women"], legacy:true },
  {
    id: "gel-polish",
    category: "nails",
    label: "ژلیش ناخن (نوع نامشخص)",
    audiences: ["women"],
    legacy: true,
  },
  { id: "polish-hands", category: "nails", label: "لاک معمولی دست", audiences: ["women"], legacy: true, },
  { id: "polish-feet", category: "nails", label: "لاک معمولی پا", audiences: ["women"], legacy: true, },
  { id: "nail-overlay", category: "nails", label: "لمینت و تقویت ناخن طبیعی", audiences: ["women"], legacy: true, },
  { id: "gel-removal", category: "nails", label: "ریموو ژلیش", audiences: ["women"], legacy: true, },
  { id: "nail-extension-removal", category: "nails", label: "ریموو کاشت ناخن", audiences: ["women"], legacy: true, },
  { id: "nail-repair", category: "nails", label: "ترمیم یک ناخن شکسته", audiences: ["women"], legacy: true, },
  { id: "makeup", category: "makeup", label: "میکاپ مهمانی", audiences: ["women"] },
  {
    id: "bridal",
    category: "makeup",
    label: "میکاپ عروس",
    audiences: ["women"],
  },
  { id: "lash-lift", category: "lashes", label: "لیفت و لمینت مژه", audiences: ["women"] },
  { id: "lash-tint", category: "lashes", label: "رنگ مژه", audiences: ["women"] },
  { id: "lash-extension", category: "lashes", label: "اکستنشن مژه", audiences: ["women"] },
  { id: "lash-refill", category: "lashes", label: "ترمیم اکستنشن مژه", audiences: ["women"] },
  { id: "lash-removal", category: "lashes", label: "ریموو اکستنشن مژه", audiences: ["women"] },
  { id: "brow", category: "lashes", label: "اصلاح و مرتب کردن ابرو", audiences: ["women"] },
  { id: "brow-lift", category: "lashes", label: "لیفت و لمینت ابرو", audiences: ["women"] },
  { id: "brow-tint", category: "lashes", label: "رنگ ابرو", audiences: ["women"] },
  {
    id: "skin-care",
    category: "skin",
    label: "فیشیال و پاکسازی",
    audiences: ["women", "men"],
  },
];
export function serviceLabelForAudience(service: Service, audience: Audience) {
  return service.labelsByAudience?.[audience] ?? service.label;
}

export function servicesFor(
  audience: Audience | null,
  category: BeautyCategory | null,
) {
  if (!audience) return [];
  return services
    .filter(service => service.category === category && service.audiences.includes(audience))
    .map(service => {
      const label = serviceLabelForAudience(service, audience);
      return label === service.label ? service : { ...service, label };
    });
}

export function publicServicesFor(audience: Audience | null, category: BeautyCategory | null) {
  return audience ? servicesFor(audience, category).filter(service => availableForNewSetup(service, [audience])) : [];
}

export function availableForNewSetup(service: Service, audiences: readonly Audience[]) {
  if (service.legacy || service.id === "root-color") return false;
  if (service.category !== "hair" || audiences.includes("women") && service.audiences.includes("women")) return true;
  return ["full-grooming", "haircut", "beard", "hair-styling", "color", "hair-straighten", "groom"].includes(service.id);
}

export function instagramProfileUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !["instagram.com", "www.instagram.com"].includes(url.hostname) ||
      !/^\/[a-zA-Z0-9_.]+\/?$/.test(url.pathname)
    )
      return null;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
