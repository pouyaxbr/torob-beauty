"use client";
import ErrorScreen from '../shared/error-screen';
export default function MixinError({reset}:{error:Error;reset:()=>void}){return <ErrorScreen status={500} mixin onRetry={reset}/>;}
