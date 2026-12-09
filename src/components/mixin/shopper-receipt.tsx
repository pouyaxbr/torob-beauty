"use client";
import OrderAppointments from "./order-appointments";
import Icon from "../discovery/icon";
import {dateLabel,price,number,type Venue} from "../../lib/booking/catalog";
import {clockLabel,minutesOf} from "../../lib/booking/filters";
import {persianDigits} from "../../lib/shared/numbers";
import {paymentLabels} from "../../lib/booking/orders";
export type ShopperReceiptData={courtId?:string;items?:ShopperReceiptData[];reviewEligible?:boolean;review?:{stars:number;comment:string};orderNumber?:string;date:string;time:string;duration:number;courtName?:string;orderStatus:string;total:number;basePrice?:number;customerName?:string;phone?:string;paymentStatus:string;createdAt?:string;paidAt?:string;gateway?:string;extras:{name:string;quantity:number;price:number;unit?:string}[];discount?:{code:string;amount:number};reference?:string};
function timestamp(value:string|undefined){return value && !Number.isNaN(Date.parse(value)) ? new Intl.DateTimeFormat("fa-IR",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Tehran"}).format(new Date(value)) : "";}
export default function ShopperReceipt({order,venue}:{order:ShopperReceiptData;venue:Venue}){
 const extras=order.extras.reduce((sum,e)=>sum+e.price*e.quantity,0),base=order.basePrice ?? order.total+(order.discount?.amount || 0)-extras;
 return <div className="mx-receipt">
  <header className="mx-receipt-heading"><span className="mx-receipt-symbol"><Icon name="orders" size={26}/></span><div><span>شماره سفارش</span><strong dir="ltr">{order.orderNumber || "ثبت نشده"}</strong></div></header>
  <div className="mx-receipt-badges"><span className={"mx-badge mx-receipt-status "+(order.orderStatus==="cancelled" ? "cancelled" : "reserved")}>{order.orderStatus==="cancelled" ? "لغو شده" : "رزرو شده"}</span><span className={"mx-badge mx-payment-tag "+order.paymentStatus}>{paymentLabels[order.paymentStatus]}</span></div>
  <OrderAppointments venue={venue} items={(order.items||[order]).map(i=>({id:i.courtId,name:i.courtName,date:i.date,time:i.time,duration:i.duration,amount:order.items?i.total:undefined,cancelled:i.orderStatus==='cancelled'}))}/>

  {(order.customerName || order.phone) && <section className="mx-receipt-section"><h3>اطلاعات رزروکننده</h3><dl className="mx-receipt-details">{order.customerName && <div><dt>نام و نام خانوادگی</dt><dd>{order.customerName}</dd></div>}{order.phone && <div><dt>شماره موبایل</dt><dd><bdi dir="ltr">{persianDigits(order.phone)}</bdi></dd></div>}</dl></section>}
  <section className="mx-receipt-section"><h3>صورت حساب</h3><dl className="mx-receipt-invoice"><div><dt>رزرو خدمت</dt><dd>{price(base)}</dd></div>{order.extras.map((e,i)=><div key={i}><dt>{e.name}{e.unit==="each" && <small>{number(e.quantity)} {venue.beauty ? "ناخن" : "عدد"}</small>}</dt><dd>{price(e.price*e.quantity)}</dd></div>)}{order.discount && <div className="mx-receipt-discount"><dt>تخفیف <bdi dir="ltr">({order.discount.code})</bdi></dt><dd>− {price(order.discount.amount)}</dd></div>}<div className="mx-receipt-invoice-total"><dt>مبلغ سفارش</dt><dd>{price(order.total)}</dd></div></dl></section>
  {(order.gateway || order.reference || order.paidAt) && <section className="mx-receipt-section"><h3><Icon name="payment" size={18}/>اطلاعات پرداخت</h3><dl className="mx-receipt-details">{order.gateway && <div><dt>درگاه</dt><dd>{order.gateway}</dd></div>}{order.reference && <div><dt>کد پیگیری</dt><dd><bdi dir="ltr">{order.reference}</bdi></dd></div>}{order.paidAt && <div><dt>زمان پرداخت</dt><dd>{timestamp(order.paidAt)}</dd></div>}</dl></section>}
  {order.createdAt && <p className="mx-receipt-created">ثبت سفارش: {timestamp(order.createdAt)}</p>}
  <div className="mx-receipt-help"><Icon name="phone" size={20}/><div><strong>برای تغییر یا لغو رزرو</strong><p>با پشتیبانی سالن هماهنگ کن.</p></div></div>
 </div>;
}
