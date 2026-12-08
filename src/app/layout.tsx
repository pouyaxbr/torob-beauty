import type { Viewport } from "next";
import { mixinBookingIcons } from "../lib/mixin-booking-brand";
import { headers } from "next/headers";
import { mobileInputPolicy } from "../lib/mobile-viewport";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./style.css";
import "./mixin.css";
const vazirmatn = localFont({
  src: "../assets/Vazirmatn.woff2",
  variable: "--font-vazirmatn",
  weight: "100 900",
  display: "swap",
});
const mixinDeployment=process.env.SITE_MODE==="mixin";
const iconRoot = "/icons/torob-beauty";
export const metadata = {
  applicationName: mixinDeployment ? "میکسین رزرو و نوبت‌دهی" : "ترب بیوتی",
  icons: mixinDeployment ? mixinBookingIcons : {
    icon: [{ url: iconRoot + "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: iconRoot + "/apple-180.png", sizes: "180x180" }],
  },
  title: mixinDeployment?"میکسین رزرو و نوبت دهی | سایت اختصاصی سالن":"ترب بیوتی | جستجو و رزرو خدمات زیبایی",
  description: "جستجو و رزرو خدمات زیبایی",
  robots: { index: false, follow: false },
};
export async function generateViewport(): Promise<Viewport> {
  const policy = mobileInputPolicy((await headers()).get("user-agent") || "");
  return { themeColor: mixinDeployment ? "#24204A" : "#FFFFFF", width:"device-width", initialScale:1, userScalable:true, ...(policy.safariFocusLimit ? {maximumScale:1} : {}) };
}
export default async function Layout({ children }: { children: ReactNode }) {
  const policy = mobileInputPolicy((await headers()).get("user-agent") || "");
  return (
    <html lang="fa" dir="rtl" data-mobile-field-size={policy.fieldSize}>
      <body className={vazirmatn.variable}>{children}</body>
    </html>
  );
}
