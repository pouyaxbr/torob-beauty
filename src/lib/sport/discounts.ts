import {latinDigits} from "../shared/numbers.ts";
export type DiscountCode={managedBy?:"torob";id:string;code:string;type:"percent"|"fixed";value:number;minimum:number;limit:number|null;expiresOn:string|null;active:boolean;used:number};
export function normalizeDiscountCode(code:string){return latinDigits(code).trim().toUpperCase();}
export function discountQuote(codes:DiscountCode[]|undefined,code:string,subtotal:number,today:string){
  const normalized=normalizeDiscountCode(code);
  if(!normalized)return null;
  const discount=codes?.find(c=>c.code===normalized);
  if(!discount || !discount.active)throw Error("کد تخفیف معتبر نیست.");
  if(discount.expiresOn && discount.expiresOn<today)throw Error("مهلت این کد تخفیف تمام شده است.");
  if(discount.limit!==null && discount.used>=discount.limit)throw Error("ظرفیت استفاده از این کد تمام شده است.");
  if(!Number.isSafeInteger(subtotal) || subtotal<1)throw Error("مبلغ رزرو معتبر نیست.");
  if(subtotal<discount.minimum)throw Error("مبلغ رزرو کمتر از حداقل خرید این کد است.");
  const amount=Math.min(subtotal,discount.type==="percent" ? Math.floor(subtotal*discount.value/100) : discount.value);
  return {id:discount.id,code:normalized,amount};
}

export const torobOfferCode="TOROB-BEAUTY";
export function torobBonusDays(percent:number){if(!Number.isInteger(percent)||percent<10||percent>70||percent%10)throw Error("درصد تخفیف باید از ۱۰ تا ۷۰، با گام ۱۰ باشد.");return percent+20;}
export type DiscountFilters={status:string[];type:string[];origin:string[];expiry:string[]};
export const emptyDiscountFilters:DiscountFilters={status:[],type:[],origin:[],expiry:[]};
export function filterDiscounts(codes:DiscountCode[],filters:DiscountFilters,query:string,today:string){return codes.filter(d=>{
 const expired=!!d.expiresOn&&d.expiresOn<today,finished=d.limit!==null&&d.used>=d.limit;
 return d.code.includes(normalizeDiscountCode(query)) && (!filters.status.length || filters.status.some(s=>s==="active" ? d.active&&!expired&&!finished : s==="inactive" ? !d.active : s==="expired" ? expired : finished)) && (!filters.type.length || filters.type.includes(d.type)) && (!filters.origin.length || filters.origin.includes(d.managedBy==="torob"?"torob":"manual")) && (!filters.expiry.length || filters.expiry.some(value=>value.startsWith("until:") ? !!d.expiresOn && d.expiresOn<=value.slice(6) : value===(d.expiresOn?"dated":"unlimited")));
});}
export type OfferVenue={torobStatus?:string;torobOffer?:{percent:number;active?:boolean}};
export function hasTorobOffer(venue:OfferVenue){return !!venue.torobOffer && venue.torobOffer.active!==false && (venue.torobStatus===undefined || venue.torobStatus==="connected");}
export function offerPrice(venue:OfferVenue,amount:number){return hasTorobOffer(venue) ? amount-Math.floor(amount*venue.torobOffer!.percent/100) : amount;}

export function offerSubtotal(venue:OfferVenue,base:number,extras:{price:number;quantity:number}[]){return offerPrice(venue,base)+extras.reduce((sum,item)=>sum+offerPrice(venue,item.price)*item.quantity,0);}

// Rename only the managed active code. Reward deadlines, usage and historical receipts stay intact.
export function migrateManagedDiscountCodes(data:import('./demo-inventory.ts').DemoInventory){
 let changed=false;
 const venues=data.venues.map(venue=>{
  if(!venue.discounts?.some(d=>d.managedBy==="torob"&&d.code==="TOROBSPORT"))return venue;
  changed=true;return {...venue,discounts:venue.discounts.map(d=>d.managedBy==="torob"&&d.code==="TOROBSPORT"?{...d,code:torobOfferCode}:d)};
 });
 return changed ? {...data,venues} : data;
}
