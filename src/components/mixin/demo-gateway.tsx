"use client";
import {useEffect,useState} from 'react';
import Icon from '../discovery/icon';
import {price} from '../../lib/booking/catalog';
export default function DemoGateway(){
 const [data,setData]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const token=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('token')||'';
 useEffect(()=>{fetch('/api/demo-payment?token='+encodeURIComponent(token)).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);}).catch(e=>setError(e.message));},[token]);
 async function complete(outcome:string){setBusy(true);setError('');try{const r=await fetch('/api/demo-payment',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'complete',token,outcome})}),d=await r.json();if(!r.ok)throw Error(d.error);window.location.assign(d.returnPath+(d.returnPath.includes('?')?'&':'?')+'payment='+encodeURIComponent(token));}catch(e){setError((e as Error).message);setBusy(false);}}
 return <main className="mx-site mx-demo-gateway" dir="rtl"><section className="mixin-panel"><Icon name="payment" size={36}/><h1>درگاه پرداخت آزمایشی</h1><p>این صفحه فقط شبیه‌ساز درگاه است. اطلاعات بانکی وارد نکن؛ پولی جابه‌جا نمی‌شود.</p>{data&&<><p>{data.gatewayType==='installment'?'پرداخت قسطی':'پرداخت نقدی'}</p><strong className="mx-demo-payment-total">{price(data.total)}</strong><div className="mx-form-actions"><button className="mixin-primary" disabled={busy} onClick={()=>void complete('success')}><Icon name="check" size={18}/>{busy?'در حال بررسی...':'پرداخت آزمایشی'}</button><button className="mx-outline" disabled={busy} onClick={()=>void complete('failure')}>انصراف از پرداخت</button></div></>}{error&&<p role="alert">{error}</p>}{!data&&!error&&<p role="status">در حال دریافت پرداخت...</p>}</section></main>;
}
