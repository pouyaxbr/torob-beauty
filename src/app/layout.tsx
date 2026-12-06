import type { Viewport } from "next";
import { headers } from "next/headers";
import { mobileInputPolicy } from "../lib/mobile-viewport";
import type { ReactNode } from "react";
import brand from "../../docs/assets/torob-beauty.svg";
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
export const metadata = {
  icons: { icon: [{ url: mixinDeployment?"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2732%27 height=%2732%27/%3E":brand.src, type: "image/svg+xml" }] },
  title: mixinDeployment?"میکسین رزرو و نوبت دهی | سایت اختصاصی سالن":"ترب بیوتی | جستجو و رزرو خدمات زیبایی",
  description: "جستجو و رزرو خدمات زیبایی",
  robots: { index: false, follow: false },
};
export async function generateViewport(): Promise<Viewport> {
  const policy = mobileInputPolicy((await headers()).get("user-agent") || "");
  return { width:"device-width", initialScale:1, userScalable:true, ...(policy.safariFocusLimit ? {maximumScale:1} : {}) };
}
export default async function Layout({ children }: { children: ReactNode }) {
  const policy = mobileInputPolicy((await headers()).get("user-agent") || "");
  return (
    <html lang="fa" dir="rtl" data-mobile-field-size={policy.fieldSize}>
      <body className={vazirmatn.variable}>{children}</body>
    </html>
  );
}
