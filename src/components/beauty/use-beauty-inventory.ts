"use client";
import {useCallback,useEffect,useMemo,useState} from 'react';
import type {DemoInventory} from '../../lib/sport/demo-inventory';
import {liveBeautyVenues} from '../../lib/beauty/live';
import {beautyVenues} from '../../lib/beauty/demo';
export function useBeautyInventory(){
 const [data,setData]=useState<DemoInventory|null>(null),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const refresh=useCallback(async()=>{
  try{const r=await fetch('/api/inventory',{cache:'no-store',signal:AbortSignal.timeout(12000)});const value=await r.json();if(!r.ok||!value.data)throw Error('اطلاعات سالن ها دریافت نشد.');setData(value.data);setError('');setReady(true);return value.data as DemoInventory;}
  catch(e){setError((e as Error).message);setReady(true);return null;}
 },[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},5000);return()=>clearInterval(timer);},[refresh]);
 const venues=useMemo(()=>[...(data?liveBeautyVenues(data):[]),...beautyVenues.filter(v=>v.connection!=='mixin')],[data]);
 return {venues,refresh,error,ready};
}
