import {services,type BeautyCategory} from '../beauty/catalog.ts';
import type {SalonObservation,MergedSalon} from './model.ts';
export function normalized(value:unknown){return String(value??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim();}
export function canonicalSalonName(value: unknown): string {
  const name = normalized(value);
  const promotion = /(?:^|\s|[|،–—-])(?:(?:تا\s+)?\d{1,3}\s*(?:%|٪|درصد)\s*تخفیف|تخفیف\s+(?:ویژه|باورنکردنی|\d{1,3}\s*(?:%|٪|درصد)))/;
  const match = promotion.exec(name);
  if (!match) return name;
  return name.slice(0, match.index).replace(/[\s|،:–—!«»()-]+$/g, "");
}
export function shortSalonAddress(city:string|null,neighborhood:string|null,address:string|null){if(!address)return city;let street=normalized(address);if(neighborhood&&street.startsWith(neighborhood))street=street.slice(neighborhood.length);else if(city&&street.startsWith(city+'،'))street=street.slice(city.length+1);street=street.replace(/^[،,\s-]+/,'').split(/پلاک|طبقه|واحد/)[0].trim().slice(0,100);return [city,neighborhood?'محدوده '+neighborhood:null,street||null].filter(Boolean).join('، ');}
export function telephone(value:unknown){const s=normalized(value).replace(/[\s()−-]/g,'').replace(/^\+98|^0098/,'0');return /^0(?:9\d{9}|[1-8]\d{9})$/.test(s)?s:null;}
const patterns: [string, RegExp][] = [
 ['gel-removal', /(?:ریموو|ریمو|برداشتن).*ژلیش/],
 ['nail-extension-removal', /(?:ریموو|ریمو|برداشتن).*(?:کاشت|ناخن مصنوعی)/],
 ['gel-manicure', /ژلیش دست و مانیکور|مانیکور و ژلیش دست/],
 ['gel-pedicure', /ژلیش پا و پدیکور|پدیکور و ژلیش پا/],
 ['gel-manicure', /(?:ژلیش|لاک ژل)(?: ناخن)?\s*دست/],
 ['gel-pedicure', /(?:ژلیش|لاک ژل)(?: ناخن)?\s*پا/],
 ['gel-polish', /ژلیش/],
 ['polish-hands', /لاک (?:معمولی )?دست/],
 ['polish-feet', /لاک (?:معمولی )?پا/],
 ['nail-overlay', /لمینت.*ناخن|کاور.*ناخن/],
 ['nail-repair', /ترمیم.*ناخن شکسته|ترمیم تک ناخن/],
 ['nail-refill', /ترمیم.*ناخن|ترمیم.*کاشت/],
 ['nail-extension', /کاشت.*ناخن/],
 ['manicure', /مانیکور/],
 ['pedicure', /پدیکور/],
 ['lash-removal', /(?:ریموو|ریمو|برداشتن).*مژه/],
 ['lash-refill', /ترمیم.*مژه/],
 ['lash-extension', /اکستنشن.*مژه|کاشت.*مژه/],
 ['lash-lift', /لیفت.*مژه|لمینت.*مژه/],
 ['brow-lift', /لیفت.*ابرو|لمینت.*ابرو/],
 ['brow-tint', /(?:رنگ|تینت).*ابرو|ابرو.*(?:رنگ|تینت)/],
 ['lash-tint', /(?:رنگ|تینت).*مژه|مژه.*(?:رنگ|تینت)/],
 ['brow', /اصلاح.*ابرو/],
 ['bridal', /میکاپ.*عروس|آرایش.*عروس/],
 ['makeup', /میکاپ|میک[ ‌]?آپ|گریم/],
 ['skin-care', /فیشیال|پاکسازی.*پوست/],
 ['beard', /اصلاح.*ریش/],
 ['haircut', /کوتاهی.*مو|اصلاح.*مو|اصلاح.*سر/],
 ['hair-extension-removal', /(?:ریموو|ریمو|برداشتن).*اکستنشن.*مو/],
 ['hair-extension', /اکستنشن.*مو/],
 ['root-color', /رنگ.*ریشه/],
 ['hair-lightening', /دکلره|بالیاژ|آمبره|هایلایت|لایت.*مو|رنگ و مش|مش و هایلایت/],
 ['hair-braids', /بافت.*مو/],
 ['hair-straighten', /صافی.*مو|کراتین(?:ه)?.*مو/],
 ['hair-treatment', /احیا.*مو|پروتئین تراپی/],
 ['hair-perm', /فر دائم/],
 ['color', /رنگ.*مو/],
 ['blowdry', /براشینگ|حالت.*مو/],
 ['updo', /شینیون/],
];
export function mapService(name: string) {
  const text = normalized(name);
  const category = categoryHints(text)[0] ?? null;
  const combinesLashAndBrow = /مژه/.test(text) && /ابرو/.test(text);
  const combinesLiftAndTint = /لیفت|لمینت/.test(text) && /رنگ|تینت/.test(text);
  if (/مژه|ابرو/.test(text) && (combinesLashAndBrow || combinesLiftAndTint || /مژه.*موقت|موقت.*مژه/.test(text))) {
    return { serviceId: null, category: "lashes" as const };
  }
  const bundle = /پکیج|پک |بسته |مو و ریش|کوپ.*براش|کوتاهی.*براش|مانیکور.*و.*پدیکور|(?:ژلیش|لاک ژل).*دست.*و.*پا|(?:میکاپ|آرایش).*عروس.*و|داماد.*(?:یا|و).*عروس/;
  const extra = /فرنچ|کروم|طراحی.*ناخن/;
  if (bundle.test(text) || extra.test(text)) {
    return { serviceId: null, category: category ?? (/مو و ریش|کوپ.*براش/.test(text) ? "hair" as const : null) };
  }
  const id = patterns.find(([, pattern]) => pattern.test(text))?.[0];
  const match = services.find(service => service.id === id);
  return { serviceId: match?.id ?? null, category: match?.category ?? category };
}
export function categoryHints(text:string):BeautyCategory[]{const t=normalized(text);return (['hair','nails','makeup','lashes','skin'] as const).filter(c=>({hair:/مو|پیرایش|آرایشگاه|کوپ|براش|رنگ ریشه|دکلره|کراتین|barber|hair/i,nails:/ناخن|مانیکور|پدیکور|nails/i,makeup:/میکاپ|گریم|آرایش عروس|makeup/i,lashes:/مژه|ابرو|brow|lash/i,skin:/مراقبت.*پوست|پاکسازی.*پوست|خدمات پوست|فیشیال|skin care/i})[c].test(t));}
export function masterAmenities(values:string[]){const rules:[string,RegExp][]=[['پارکینگ',/پارکینگ|parking/i],['نزدیک مترو',/نزدیک.*مترو|دسترسی.*مترو/],['دسترسی با آسانسور',/آسانسور|elevator/i],['دسترسی ویلچر',/ویلچر|wheelchair/i],['فضای خصوصی',/فضای خصوصی|اتاق خصوصی/]];const amenities=rules.filter(([,re])=>values.some(v=>re.test(normalized(v)))).map(([name])=>name);return {amenities,unmappedAmenities:values.filter(v=>!rules.some(([,r])=>r.test(normalized(v))))};}
export function money(value:unknown,currency:unknown){const n=Number(normalized(value).replace(/[,٬\s]/g,'')),unit=normalized(currency).toUpperCase();if(!Number.isFinite(n)||n<=0||!['IRR','IRT','تومان','ریال'].includes(unit))return null;const result=['IRR','ریال'].includes(unit)?n/10:n;return Number.isSafeInteger(result)&&result>=1000&&result<=100000000?result:null;}
export function quality(o:SalonObservation){return (o.name?10:0)+(o.phone?20:0)+(o.coordinate&&o.coordinatePrecision==='point'?20:0)+(o.address?10:0)+(o.audiences.length?10:0)+(o.categories.length?10:0)+(o.rating?5:0)+(o.services.some(s=>s.price!==null)?10:0)+(o.instagram?5:0);}
const near=(a:SalonObservation,b:SalonObservation)=>!a.coordinate||!b.coordinate||Math.hypot(a.coordinate[0]-b.coordinate[0],a.coordinate[1]-b.coordinate[1])<.001;
export function mergeSalons(observations:SalonObservation[]):MergedSalon[]{
 const groups:SalonObservation[][]=[];
 for(const row of observations){const group=groups.find(g=>g.some(other=>(other.id===row.id||!!row.phone&&other.phone===row.phone&&near(row,other)&&((!!row.coordinate&&!!other.coordinate)||normalized(row.address)===normalized(other.address))&&canonicalSalonName(row.name)===canonicalSalonName(other.name))));if(group)group.push(row);else groups.push([row]);}
 return groups.map(group=>{const sorted=[...group].sort((a,b)=>quality(b)-quality(a)||b.evidence.observedAt.localeCompare(a.evidence.observedAt)),first=sorted[0],merged={...first,fieldEvidence:{...first.fieldEvidence},services:[...first.services],observations:sorted.map(o=>o.evidence),qualityScore:quality(first),publishable:false};
 for(const next of sorted.slice(1)){for(const key of ['phone','address','shortAddress','coordinate','instagram','bookingUrl','city'] as const)if(!merged[key]&&next[key]){Object.assign(merged,{[key]:next[key]});merged.fieldEvidence[key]=next.evidence;if(key==='coordinate')merged.coordinatePrecision=next.coordinatePrecision;}merged.audiences=[...new Set([...merged.audiences,...next.audiences])];merged.categories=[...new Set([...merged.categories,...next.categories])];merged.amenities=[...new Set([...merged.amenities,...next.amenities])];for(const s of next.services)if(!merged.services.some(v=>v.name===s.name&&v.evidence.source===s.evidence.source))merged.services.push(s);}
 const p=merged.coordinate;merged.qualityScore=quality(merged);merged.publishable=!!((p?(p[0]>=35.55&&p[0]<=35.87&&p[1]>=51.1&&p[1]<=51.65):merged.city==='تهران'&&!/ورامین|قرچک|پاکدشت|اسلامشهر|رباط کریم|شهریار|شهر قدس|پردیس|رودهن|بومهن|دماوند|کرج|چهاردانگه/.test(merged.address||''))&&merged.audiences.length&&merged.categories.length&&(merged.phone||merged.bookingUrl)&&!merged.warnings.some(w=>['demo_listing','medical_provider_out_of_scope','source_unavailable'].includes(w)));return merged;
 }).sort((a,b)=>b.qualityScore-a.qualityScore||a.name.localeCompare(b.name,'fa'));
}
