"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {DemoInventory} from '../../lib/booking/demo-inventory';
import {liveBeautyVenues} from '../../lib/beauty/live';
import type {BeautyVenue} from '../../lib/beauty/demo';
export function useBeautyInventory(){
 const [external,setExternal]=useState<BeautyVenue[]>([]);
 useEffect(()=>{let active=true;const read=async()=>{try{const r=await fetch("/api/beauty-catalog",{cache:"no-store",signal:AbortSignal.timeout(12000)});const d=await r.json();if(r.ok&&Array.isArray(d.venues)&&active)setExternal(d.venues);}catch{}};void read();const timer=setInterval(()=>{if(document.visibilityState==="visible")void read();},60000);return()=>{active=false;clearInterval(timer);};},[]);
 const [data,setData]=useState<DemoInventory|null>(null),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const usingProjection = useRef(false);
 const requestVersion = useRef(0);
 const refresh = useCallback(async () => {
  const request = ++requestVersion.current;
  try {
   const response = await fetch('/api/inventory?view=beauty', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
   const value = await response.json();
   if (!response.ok || !value.data) throw Error('اطلاعات سالن ها دریافت نشد.');
   if (request === requestVersion.current) {
    usingProjection.current = value.inventorySource === 'webhook';
    setData(value.data);
    setError('');
    setReady(true);
   }
   return value.data as DemoInventory;
  } catch (error) {
   if (request === requestVersion.current) {
    setError((error as Error).message);
    setReady(true);
   }
   return null;
  }
 }, []);
 useEffect(() => {
  let active = true;
  let timer: ReturnType<typeof setTimeout>;
  const tick = async () => {
   if (document.visibilityState === 'visible') await refresh();
   if (active) timer = setTimeout(tick, usingProjection.current ? 15000 : 5000);
  };
  const onVisible = () => {
   if (document.visibilityState === 'visible') void refresh();
  };
  void tick();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
   active = false;
   requestVersion.current++;
   clearTimeout(timer);
   document.removeEventListener('visibilitychange', onVisible);
  };
 }, [refresh]);
 const venues=useMemo(()=>[...(data?liveBeautyVenues(data):[]),...external],[data,external]);
 return {venues,refresh,error,ready,serverNow:data?.serverNow};
}
