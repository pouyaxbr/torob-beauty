import type { Metadata } from "next";

export const mixinBookingIconRoot = "/icons/mixin-booking";

export const mixinBookingIcons: Metadata["icons"] = {
  icon: [{ url: mixinBookingIconRoot + "/favicon.svg", type: "image/svg+xml" }],
  apple: [{ url: mixinBookingIconRoot + "/apple-180.png", sizes: "180x180" }],
};
