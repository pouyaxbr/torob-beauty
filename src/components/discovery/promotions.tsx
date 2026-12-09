"use client";
import {useState} from "react";
import Icon from './icon';
import {number} from '../../lib/booking/catalog';
export function DiscountRibbon({percent}:{percent:number}){
 return <div className="discovery-ribbon-corner"><span className="discovery-discount-ribbon"><Icon name="discount" size={16}/>{number(percent)}٪ تخفیف</span></div>;
}
export function InstallmentBadge({sample=false}:{sample?:boolean}){
 const [pinned,setPinned]=useState(false),[hovered,setHovered]=useState(false),[suppressHover,setSuppressHover]=useState(false);
 const expanded=pinned || (hovered&&!suppressHover);
 return <button type="button" className="discovery-installment-badge" aria-label="رزرو قسطی" aria-expanded={expanded}
 onPointerEnter={e=>{if(e.pointerType==='mouse')setHovered(true);}}
 onPointerLeave={()=>{setHovered(false);setSuppressHover(false);}}
 onClick={()=>{if(expanded){setPinned(false);setSuppressHover(true);}else{setPinned(true);setSuppressHover(false);}}}>
 <Icon name="payment" size={16}/><span className="discovery-installment-label" aria-hidden={!expanded}><span>رزرو قسطی{sample&&<small> (نمونه)</small>}</span></span>
 </button>;
}
