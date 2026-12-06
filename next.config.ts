import type { NextConfig } from "next";

const config: NextConfig = {
  // The phone accesses the development server through this Mac's LAN address.
  allowedDevOrigins: [
    "127.0.0.1",
    "172.20.10.2",
  ],
};

export default config;
