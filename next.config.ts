import type { NextConfig } from "next";

const mixinOnly=process.env.SITE_MODE==='mixin';
const pages=['admin','login','signup','onboarding'];
const config: NextConfig = {
  env:{NEXT_PUBLIC_SITE_MODE:process.env.SITE_MODE||'sport'},
  async redirects(){return mixinOnly?[{source:'/mixin',destination:'/',permanent:false},...pages.map(page=>({source:'/mixin/'+page,destination:'/'+page,permanent:false}))]:[];},
  async rewrites(){return mixinOnly?pages.map(page=>({source:'/'+page,destination:'/mixin/'+page})):[];},
  // The phone accesses the development server through this Mac's LAN address.
  allowedDevOrigins: [
    "127.0.0.1",
    "172.20.10.2",
  ],
};

export default config;
