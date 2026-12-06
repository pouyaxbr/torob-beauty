"use client";
import {useState} from 'react';
import ErrorScreen from '../../../components/shared/error-screen';
export default function States(){const [status,setStatus]=useState(404),[mixin,setMixin]=useState(false),[dark,setDark]=useState(false);return <><nav className="state-lab-nav" aria-label="پیش‌نمایش وضعیت‌ها">{[401,403,404,409,410,429,500,503].map(code=><button key={code} onClick={()=>setStatus(code)} aria-pressed={status===code}>{code}</button>)}<button onClick={()=>setMixin(!mixin)}>{mixin?'ترب بیوتی':'میکسین'}</button><button onClick={()=>setDark(!dark)}>{dark?"حالت روشن":"حالت تاریک"}</button></nav><ErrorScreen key={status+String(mixin)} status={status} mixin={mixin} mode={dark?"dark":"light"}/></>;}
