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
};
export const services: Service[] = [
  {
    id: "haircut",
    category: "hair",
    label: "کوتاهی مو",
    audiences: ["women", "men"],
  },
  {
    id: "beard",
    category: "hair",
    label: "اصلاح و مرتب کردن ریش",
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
  { id: "updo", category: "hair", label: "شینیون", audiences: ["women"] },
  { id: "manicure", category: "nails", label: "مانیکور", audiences: ["women"] },
  { id: "pedicure", category: "nails", label: "پدیکور", audiences: ["women"] },
  {
    id: "nail-extension",
    category: "nails",
    label: "کاشت ناخن",
    audiences: ["women"],
  },
  {
    id: "nail-refill",
    category: "nails",
    label: "ترمیم ناخن",
    audiences: ["women"],
  },
  {id:"gel-polish-hands",category:"nails",label:"ژلیش دست",audiences:["women"]},
  {id:"gel-polish-feet",category:"nails",label:"ژلیش پا",audiences:["women"]},
  {
    id: "gel-polish",
    category: "nails",
    label: "ژلیش ناخن",
    audiences: ["women"],
  },
  { id: "makeup", category: "makeup", label: "میکاپ", audiences: ["women"] },
  {
    id: "bridal",
    category: "makeup",
    label: "میکاپ عروس",
    audiences: ["women"],
  },
  {
    id: "brow",
    category: "lashes",
    label: "اصلاح و مرتب کردن ابرو",
    audiences: ["women"],
  },
  {
    id: "lash-lift",
    category: "lashes",
    label: "لیفت و لمینت مژه",
    audiences: ["women"],
  },
  {
    id: "lash-extension",
    category: "lashes",
    label: "اکستنشن مژه",
    audiences: ["women"],
  },
  {
    id: "brow-lift",
    category: "lashes",
    label: "لیفت و لمینت ابرو",
    audiences: ["women"],
  },
  {
    id: "skin-care",
    category: "skin",
    label: "پاکسازی و مراقبت سطحی پوست",
    audiences: ["women", "men"],
  },
];
export function servicesFor(
  audience: Audience | null,
  category: BeautyCategory | null,
) {
  return services.filter(
    (s) =>
      s.category === category && audience && s.audiences.includes(audience),
  );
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
