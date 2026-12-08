import { mixinBookingIcons } from "../../../lib/mixin-booking-brand";
import type { Metadata } from 'next';
export const metadata:Metadata={title:'رزرو خدمات سالن | میکسین',icons:mixinBookingIcons,robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}){return children;}
