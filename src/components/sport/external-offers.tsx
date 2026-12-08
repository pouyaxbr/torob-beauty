"use client";
import type {Venue,Sport} from '../../lib/sport/catalog';
import {number,price,dateLabel} from '../../lib/sport/catalog';
import {freshOffer,sourceNames} from '../../lib/crawler/types';
import {todayTehran} from "../../lib/sport/club-calendar";
import {requestId} from "../../lib/shared/request-id";
import Icon from './icon';
export default function ExternalOffers({venue,sport,now}:{venue:Venue;sport:Sport;now:number}){
 const offers=(venue.external?.offers||[]).filter(o=>o.sport===sport).sort((a,b)=>(a.priceFrom??Infinity)-(b.priceFrom??Infinity));
 return <section className="external-offers"><p className="external-offers-note">قیمت و سانس خالی را پیش از رزرو در سایت انتخابی بررسی کن.</p>{offers.map(offer=><article className="external-offer" key={offer.id}><header><strong>{sourceNames[offer.source]}</strong><span className="optional-tag">ارجاع به منبع</span></header><p>{offer.courtName}</p><div className="external-offer-price">{freshOffer(offer,now)&&offer.priceFrom?<><span>قیمت شروع</span><strong>{price(offer.priceFrom)}</strong></>:<span>قیمت را در سایت رزرو ببین</span>}</div>{offer.rating&&<small><Icon name="star" size={14}/>{number(offer.rating.value)} از ۵{offer.rating.count!==null?` (${number(offer.rating.count)} نظر در ${sourceNames[offer.source]})`:''}</small>}<small>آخرین دریافت: {dateLabel(todayTehran(Date.parse(offer.observedAt)),false)+"، "+new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",hour:"2-digit",minute:"2-digit"}).format(new Date(offer.observedAt))}{!freshOffer(offer,now)?' - نیازمند به روزرسانی':''}</small><a className="primary-button" href={offer.url} target="_blank" rel="noreferrer" onClick={()=>{const body=JSON.stringify({offerId:offer.id,requestId:requestId()});navigator.sendBeacon?.('/api/source-click',new Blob([body],{type:'application/json'}));}}>بررسی و رزرو در {sourceNames[offer.source]}<Icon name="external" size={16}/></a></article>)}</section>;
}
