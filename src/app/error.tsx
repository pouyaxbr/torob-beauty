"use client";
import ErrorScreen from '../components/shared/error-screen';
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}){return <ErrorScreen status={500} mixin={process.env.NEXT_PUBLIC_SITE_MODE==='mixin'} onRetry={reset}/>;}
