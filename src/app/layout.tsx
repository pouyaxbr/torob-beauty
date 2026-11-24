import type { ReactNode } from "react";
import "./style.css";

export const metadata = { title: "آزمون اتصال ترب اسپورت و میکسین", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}
