"use client";
import {useState} from 'react';
import type {Venue,Sport} from '../../lib/sport/catalog';
import {price,number} from '../../lib/sport/catalog';
import {observedSlots,externalRating} from '../../lib/crawler/catalog';
import {freshAvailability,sourceNames} from '../../lib/crawler/types';
import DateNavigation from './date-navigation';
import Icon from './icon';
export default function ExternalPreview({venue,sport,date,today,onDate,now}:{venue:Venue;sport:Sport;date:string;today:string;onDate:(v:string)=>void;now:number}){
 const courts=venue.courts.filter(c=>c.sport===sport),[selected,setSelected]=useState(courts[0]?.id||'');
 const court=courts.find(c=>c.id===selected)||courts[0],offers=venue.external!.offers.filter(o=>o.sport===sport&&'source-'+o.venueKey+'-'+o.courtKey===court?.id);
 const slots=observedSlots(venue,sport,date,now,court?.id),rated=externalRating(venue,sport),photos=court?.photos||[];
 const [photoIndex,setPhotoIndex]=useState(0),image=photos[Math.min(photoIndex,photos.length-1)];
 const services=[...new Map(offers.flatMap(o=>o.services||[]).filter(s=>s.available).map(s=>[s.name,s])).values()];
 const reviews=offers.flatMap(o=>(o.reviews||[]).map(r=>({...r,source:o.source})));
 const stale=offers.length>0&&offers.every(o=>!freshAvailability(o,now));
 return <div className="external-preview">
  {image&&<div className="external-preview-gallery"><img src={image} alt={court?.name} referrerPolicy="no-referrer"/>{photos.length>1&&<div><button className="icon-button" aria-label="عکس قبل" onClick={()=>setPhotoIndex((photoIndex+photos.length-1)%photos.length)}><Icon name="chevron"/></button><button className="icon-button" aria-label="عکس بعد" onClick={()=>setPhotoIndex((photoIndex+1)%photos.length)}><Icon name="chevron" style={{transform:'rotate(180deg)'}}/></button></div>}</div>}
  <p className="detail-meta"><Icon name="pin" size={16}/>{venue.district}</p>
  {rated?.rating&&<p className="subtle"><Icon name="star" size={14}/>{number(rated.rating.value)} ({number(rated.rating.count||0)} نظر در {sourceNames[rated.source]})</p>}
  {venue.amenities.length>0&&<section><h3>امکانات مجموعه</h3><div className="amenity-tags">{venue.amenities.map(v=><span key={v}><Icon name="check" size={14}/>{v}</span>)}</div></section>}
  <section className="court-selection"><h3>زمین‌ها</h3><div className="court-options">{courts.map(c=><button className={'court-choice'+(c.id===court?.id?' selected':'')} aria-pressed={c.id===court?.id} key={c.id} onClick={()=>{setSelected(c.id);setPhotoIndex(0);}}>{c.name}</button>)}</div><div className="court-facts">{[court?.surface,court?.coverageKnown?court.indoor?'سرپوشیده':'روباز':''].filter(Boolean).map(v=><span key={v}>{v}</span>)}</div></section>
  <DateNavigation value={date} today={today} onChange={onDate}/>
  <section><h3>سانس‌های گزارش‌شده</h3><p className="subtle">انتخاب سانس و خدمات در سایت رزرو انجام می‌شود.</p>
   {slots.length>0?<div className="external-slot-list" role="list" aria-label="سانس‌های منبع، فقط برای اطلاع">{slots.map((s,i)=><div className="external-slot" role="listitem" key={s.offerId+s.time+i}><strong dir="ltr">{s.time.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d])}</strong><span>{price(s.price)}</span><small>{sourceNames[s.source]}{s.duration===null?' - ساعت شروع':''}</small></div>)}</div>:<div className="route-explanation">{stale?'اطلاعات سانس‌ها نیاز به به روزرسانی دارد.':offers.some(o=>o.calendarDates?.includes(date))?'در آخرین دریافت، سانس آزادی برای این روز گزارش نشده.':'اطلاعات سانس‌های این روز در دسترس نیست.'} زمان خالی را در سایت رزرو بررسی کن.</div>}
  </section>
  {services.length>0&&<section><h3>تجهیزات و خدمات</h3><div className="external-service-list">{services.map(s=><div key={s.name}><span>{s.name}{s.required?' (الزامی)':''}</span><strong>{price(s.price)}</strong></div>)}</div></section>}
  {reviews.length>0&&<section><h3>نظرات در منبع</h3>{reviews.map((r,i)=><blockquote key={i}>{r.text}<small>{sourceNames[r.source]}</small></blockquote>)}</section>}
  <p className="subtle">موجودی و قیمت نهایی در سایت رزرو مشخص می‌شود.</p>
 </div>;
}
