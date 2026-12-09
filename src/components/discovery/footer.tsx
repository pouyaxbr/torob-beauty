"use client";
import brand from '../../assets/brand/torob-beauty.svg';
import BookingWordmark from "../mixin/booking-wordmark";
import Icon from './icon';
import {categories} from '../../lib/beauty/catalog';
export default function BeautyFooter({ onCategory, mixinBase = "" }: {
  mixinBase?: string;
  onCategory: (category: string) => void;
}) {
  const builder = mixinBase || "/mixin";
  const arrow = <Icon name="chevron" size={15} style={{ transform: "rotate(180deg)" }} />;
  return <footer className="discovery-footer discovery-footer-expanded">
    <div className="discovery-footer-top"><div className="discovery-footer-brand">
      <span><img className="footer-brand-mark" src={brand.src} width={48} height={48} alt="" /></span>
      <div><strong>ترب بیوتی</strong><p>جستجو و رزرو خدمات زیبایی</p></div>
    </div></div>
    <div className="discovery-footer-columns">
      <nav aria-label="خدمات زیبایی">
        <h3>خدمات زیبایی</h3>
        {categories.filter(category => category.active).map(category =>
          <button type="button" key={category.id} onClick={() => onCategory(category.id)}>{category.label}{arrow}</button>
        )}
        <a href={"https://torob.com/search/?query=" + encodeURIComponent("لوازم آرایشی و بهداشتی")}
          target="_blank" rel="noreferrer">خرید لوازم آرایشی و بهداشتی<Icon name="external" size={15} /></a>
      </nav>
      <nav aria-label="دسترسی پذیرندگان">
        <h3>برای سالن‌ها</h3>
        <a href={builder + "/admin"}>مدیریت سایت و رزروها{arrow}</a>
        <a href={builder + "/admin?section=connection"}>اتصال به ترب بیوتی{arrow}</a>
        <a href={builder + (mixinBase ? "/#plans" : "#plans")}>تعرفه‌های سایت‌ساز{arrow}</a>
      </nav>
      <section className="discovery-footer-builder"><div>
        <h3><BookingWordmark /></h3>
        <p>سایت اختصاصی سالنت را بساز و خدمات، متخصصان و نوبت‌ها را یکجا مدیریت کن.</p>
        <a href={builder} className="discovery-footer-builder-cta">ساخت سایت سالن{arrow}</a>
      </div></section>
    </div>
  </footer>;
}
