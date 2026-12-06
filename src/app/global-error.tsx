"use client";
import './style.css';
import './mixin.css';
import ErrorScreen from '../components/shared/error-screen';
export default function GlobalError({reset}:{error:Error;reset:()=>void}){return <html lang="fa" dir="rtl"><body><ErrorScreen status={500} mixin={process.env.NEXT_PUBLIC_SITE_MODE==='mixin'} onRetry={reset}/></body></html>;}
