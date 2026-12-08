import type { Metadata } from "next";
import { mixinBookingIcons } from "../../lib/mixin-booking-brand";
export const metadata: Metadata = {
  title: "میکسین | رزرو و نوبت دهی",
  icons: mixinBookingIcons,
  description: "سایت اختصاصی و پنل نوبت دهی سالن",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
