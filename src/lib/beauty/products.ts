import type {Audience,BeautyCategory} from './catalog.ts';
type ProductGroup={id:string;label:string;query:string};
const hairCare:ProductGroup={id:'haircare',label:'ماسک و مراقبت مو',query:'ماسک مو'};
const skin:ProductGroup[]=[{id:'cleanser',label:'شوینده صورت',query:'شوینده صورت'},{id:'moisturizer',label:'مرطوب کننده صورت',query:'کرم مرطوب کننده صورت'},{id:'sunscreen',label:'ضد آفتاب',query:'ضد آفتاب صورت'}];
// Consumer products, not professional salon equipment or clinical supplies.
const women:Record<BeautyCategory,ProductGroup[]>={
 hair:[{id:'dryer',label:'سشوار',query:'سشوار'},{id:'straightener',label:'اتو مو',query:'اتو مو'},hairCare],
 nails:[{id:'polish',label:'لاک ناخن',query:'لاک ناخن'},{id:'strengthener',label:'تقویت کننده ناخن',query:'تقویت کننده ناخن'},{id:'care',label:'روغن کوتیکول ناخن',query:'روغن کوتیکول ناخن'}],
 makeup:[{id:'lipstick',label:'رژ لب',query:'رژ لب'},{id:'palette',label:'پالت سایه',query:'پالت سایه چشم'},{id:'brush',label:'براش آرایشی',query:'ست براش آرایشی'}],
 lashes:[{id:'brow',label:'ژل و صابون ابرو',query:'ژل ابرو'},{id:'mascara',label:'ریمل',query:'ریمل'},{id:'remover',label:'پاک کننده آرایش چشم',query:'پاک کننده آرایش چشم'}],
 skin,spa:[],medical:[],
};
const men:Record<BeautyCategory,ProductGroup[]>={
 hair:[{id:'clipper',label:'ماشین اصلاح و ریش تراش',query:'ماشین اصلاح صورت'},{id:'styling',label:'حالت دهنده مو',query:'واکس مو'},{id:'aftershave',label:'مراقبت بعد از اصلاح',query:'افترشیو'}],
 skin,nails:[],makeup:[],lashes:[],spa:[],medical:[],
};
export function beautyProductGroups(category:BeautyCategory,audience:Audience):ProductGroup[]{return (audience==='men'?men:women)[category];}
