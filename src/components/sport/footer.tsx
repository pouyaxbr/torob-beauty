"use client";
import brand from '../../assets/brand/torob-beauty.svg';
import BookingWordmark from "../mixin/booking-wordmark";
import Icon from './icon';
import {categories} from '../../lib/beauty/catalog';
export default function SportFooter({onSport,onCategory,beauty=false,mixinBase=""}:{mixinBase?:string;onSport?:(sport:string)=>void;onCategory?:(category:string)=>void;beauty?:boolean}){
 return <footer className="sport-footer sport-footer-expanded">
  <div className="sport-footer-top"><div className="sport-footer-brand"><span><img className="footer-brand-mark" src={brand.src} width={48} height={48} alt=""/></span><div><strong>ترب بیوتی</strong><p>جستجو و رزرو خدمات زیبایی</p></div></div></div>
  <div className="sport-footer-columns">
   <nav aria-label={beauty?"خدمات زیبایی":"خدمات ورزشی"}><h3>{beauty?"خدمات زیبایی":"برای ورزشکاران"}</h3>{beauty ? categories.filter(c=>c.active).map(category=><button type="button" key={category.id} onClick={()=>onCategory?.(category.id)}>{category.label}<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></button>) : <><button type="button" onClick={()=>onSport?.('tennis')}>رزرو زمین تنیس<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></button><button type="button" onClick={()=>onSport?.('padel')}>رزرو زمین پدل<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></button></>}<a href={"https://torob.com/search/?query="+encodeURIComponent(beauty?"لوازم آرایشی و بهداشتی":"تجهیزات ورزشی")} target="_blank" rel="noreferrer">{beauty?"خرید لوازم آرایشی و بهداشتی":"خرید تجهیزات ورزشی"}<Icon name="external" size={15}/></a></nav>
   <nav aria-label="دسترسی پذیرندگان"><h3>{beauty?"برای سالن ها":"برای باشگاه ها"}</h3><a href={mixinBase+(mixinBase?"/admin":"/mixin/admin")}>مدیریت سایت و رزروها<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></a><a href={mixinBase+(mixinBase?"/admin?section=connection":"/mixin/admin?section=connection")}>اتصال به ترب بیوتی<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></a><a href={mixinBase+(mixinBase?"/#plans":"/mixin#plans")}>تعرفه های سایت ساز<Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></a></nav>
   <section className="sport-footer-builder">{!beauty&&<span className="sport-footer-builder-icon"><Icon name="world" size={23}/></span>}<div><h3>{beauty?<BookingWordmark />:"میکسین اسپورت"}</h3><p>{beauty?"سایت اختصاصی سالنت را بساز؛ خدمات، متخصصان و نوبت ها را یکجا مدیریت کن.":"سایت اختصاصی باشگاهت را بساز؛ زمین ها، سانس ها و رزروها را یکجا مدیریت کن."}</p><a href={mixinBase+(mixinBase?"/":"/mixin")} className="sport-footer-builder-cta">{beauty?"ساخت سایت سالن":"ساخت سایت رزرو ورزشی"}<Icon name="chevron" size={17} style={{transform:'rotate(180deg)'}}/></a></div></section>
  </div>
 </footer>;
}
