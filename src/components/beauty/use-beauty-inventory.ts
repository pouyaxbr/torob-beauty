"use client";
import {useCallback,useEffect,useMemo,useState} from 'react';
import type {DemoInventory} from '../../lib/sport/demo-inventory';
import {liveBeautyVenues} from '../../lib/beauty/live';
import type {BeautyVenue} from '../../lib/beauty/demo';
export function useBeautyInventory(){
 const [external,setExternal]=useState<BeautyVenue[]>([]);
 useEffect(()=>{let active=true;const read=async()=>{try{const r=await fetch("/api/beauty-catalog",{cache:"no-store",signal:AbortSignal.timeout(12000)});const d=await r.json();if(r.ok&&Array.isArray(d.venues)&&active)setExternal(d.venues);}catch{}};void read();const timer=setInterval(()=>{if(document.visibilityState==="visible")void read();},60000);return()=>{active=false;clearInterval(timer);};},[]);
 const [data,setData]=useState<DemoInventory|null>(null),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const refresh=useCallback(async()=>{
  try{const r=await fetch('/api/inventory?view=beauty',{cache:'no-store',signal:AbortSignal.timeout(12000)});const value=await r.json();if(!r.ok||!value.data)throw Error('اطلاعات سالن ها دریافت نشد.');setData(value.data);setError('');setReady(true);return value.data as DemoInventory;}
  catch(e){setError((e as Error).message);setReady(true);return null;}
 },[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},5000);return()=>clearInterval(timer);},[refresh]);
 const venues=useMemo(()=>[...(data?liveBeautyVenues(data):[]),...external],[data,external]);
 return {venues,refresh,error,ready,serverNow:data?.serverNow};
}
