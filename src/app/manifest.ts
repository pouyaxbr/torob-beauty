import type { MetadataRoute } from "next";
import { mixinBookingIconRoot } from "../lib/mixin-booking-brand";

export default function manifest(): MetadataRoute.Manifest {
  const mixin = process.env.SITE_MODE === "mixin";
  const icons = mixin ? mixinBookingIconRoot : "/icons/torob-beauty";
  return {
    id: "/",
    name: mixin ? "میکسین رزرو و نوبت‌دهی" : "ترب بیوتی",
    short_name: mixin ? "میکسین رزرو" : "ترب بیوتی",
    lang: "fa",
    dir: "rtl",
    start_url: mixin ? "/login" : "/",
    scope: "/",
    display: "standalone",
    background_color: mixin ? "#24204A" : "#FFFFFF",
    theme_color: mixin ? "#24204A" : "#FFFFFF",
    icons: [
      { src: icons + "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: icons + "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: icons + "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
