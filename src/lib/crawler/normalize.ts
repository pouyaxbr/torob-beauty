import {facilityOptions} from '../sport/mixin-model.ts';
import {latinDigits} from '../shared/numbers.ts';
import {neighborhoodAt} from '../sport/neighborhoods.ts';
export const normalizeText=(v:unknown)=>String(v??'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim();
const aliases:Record<string,string[]>={
 'پارکینگ':['پارکینگ','پارکینگ خودرو'], 'رختکن':['رختکن','رخت کن'], 'دوش':['دوش','حمام'],
 'کمد':['کمد','کمد لباس','لاکر'], 'نور شب':['نور شب','نورپردازی','روشنایی شب','پروژکتور'],
 'کافی شاپ':['کافی شاپ','کافه','بوفه','کافه و بوفه'], 'فروشگاه تجهیزات':['فروشگاه تجهیزات','فروشگاه لوازم ورزشی'],
 'وای فای':['وای فای','وایفای','wifi','wi-fi'], 'سرویس بهداشتی':['سرویس بهداشتی','توالت'],
 'آب آشامیدنی':['آب آشامیدنی','آبخوری','آب سردکن'], 'فضای انتظار':['فضای انتظار','سالن انتظار'],
 'دسترسی ویلچر':['دسترسی ویلچر','مناسب ویلچر'], 'اجاره راکت':['اجاره راکت','کرایه راکت','راکت اجاره ای'],
 'سبد توپ':['سبد توپ'], 'توپ جمع کن':['توپ جمع کن','توپ جمعکن','بال بوی','ball boy'],
};
export function masterAmenities(labels:string[],description=''){
 const result=new Set<string>(),unknown:string[]=[];
 for(const label of labels){const value=normalizeText(label).toLowerCase();const found=Object.entries(aliases).find(([,vs])=>vs.some(v=>normalizeText(v).toLowerCase()===value));if(found)result.add(found[0]);else if(value)unknown.push(normalizeText(label));}
 // Only explicit positive mentions in the club's own description, never unrelated cards/reviews.
 for(const sentence of normalizeText(description).split(/[.،؛\n]/)){
  if(/ندارد|نداریم|نیست|بدون|ممنوع|عدم/.test(sentence))continue;
  for(const [canonical,values] of Object.entries(aliases))if(values.some(v=>sentence.toLowerCase().includes(v.toLowerCase())))result.add(canonical);
 }
 return {amenities:facilityOptions.filter(v=>result.has(v)),unmapped:[...new Set(unknown)]};
}
export function businessPhone(value:unknown){let v=latinDigits(normalizeText(value)).replace(/[^+0-9]/g,'');if(v.startsWith('+98'))v='0'+v.slice(3);else if(v.startsWith('0098'))v='0'+v.slice(4);return /^0\d{10}$/.test(v)?v:null;}
export function sourceAddress(raw:string,point:[number,number]){
 const parts=normalizeText(raw).split(/\s*[-،]\s*/).filter(Boolean),mapped=neighborhoodAt(point);
 const otherProvince=/^(البرز|مازندران|گیلان|اصفهان|هرمزگان|یزد|خوزستان|فارس|قم|کردستان)$/.test(parts[0]||'');
 const cityAfterTehran=parts[0]==='تهران'&&/^(تهران|لواسان|لواسانات|دماوند|رودهن|بومهن|شمیرانات|پردیس|ورامین)$/.test(parts[1]||'');
 const index=otherProvince||cityAfterTehran?1:0;
 const knownCity=otherProvince||cityAfterTehran||/^(تهران|لواسان|لواسانات|دماوند|رودهن|بومهن|شمیرانات|کرج|پردیس|ملارد|کیش|ساری|رامسر|اهواز|بافق|چالوس|سنندج|شیراز|قم)$/.test(parts[0]||'');
 const city=knownCity?parts[index]:'تهران';
 const area=(knownCity?parts[index+1]?.replace(/^محدوده\s*/, ''):undefined)||mapped;
 const road=parts.slice(index+2).join('، ').match(/(?:خیابان|کوچه|بلوار|بزرگراه|میدان)[^،-]{0,45}/)?.[0];
 return [city,area?`محدوده ${area}`:'',road].filter(Boolean).join('، ').slice(0,110);
}
