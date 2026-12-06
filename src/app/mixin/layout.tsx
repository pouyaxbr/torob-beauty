import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "میکسین | رزرو و نوبت دهی",
  icons: {
    icon: [
      {
        url: "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2732%27 height=%2732%27/%3E",
        type: "image/svg+xml",
      },
    ],
  },
  description: "سایت اختصاصی و پنل نوبت دهی سالن",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
