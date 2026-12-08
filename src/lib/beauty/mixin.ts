import { validateNailExtras, type NailExtraConfig } from "./nail-extras.ts";
import { services, servicesFor, type Audience } from "./catalog.ts";
import {
  validateWeeklyProgram,
  validDate,
  type WeeklySlot,
} from "../sport/club-calendar.ts";
export type BeautyStaff = { id: string; name: string; active: boolean };
export type BeautyCalendar = {
  id: string;
  name: string;
  staffIds: string[];
  serviceIds: string[];
  rolling?: boolean;
  from: string;
  to: string;
  rows: WeeklySlot[];
};
export type BeautyOffering = {serviceId:string;staffId:string;price:number;duration:number;priceRules?:{start:string;end:string;days:number[];price:number}[]};
export type BeautySetup = {
  scheduleMode?: "working-hours";
  offerings?:BeautyOffering[];
  nailExtras?: NailExtraConfig[];
  audience: Audience;
  audiences?: Audience[];
  staff: BeautyStaff[];
  serviceIds: string[];
  disabledServiceIds: string[];
  calendars: BeautyCalendar[];
};
export function beautySetup(value?: BeautySetup): BeautySetup {
  return (
    value || {
      audience: "women",
      staff: [],
      serviceIds: [],
      disabledServiceIds: [],
      calendars: [],
    }
  );
}
export function beautyServiceOptions(audience: Audience | Audience[]): ReturnType<typeof servicesFor> {
  if (Array.isArray(audience)) {
    if (audience.length === 1) return beautyServiceOptions(audience[0]);
    const allowed = new Set(audience.flatMap(value => beautyServiceOptions(value).map(service => service.id)));
    return services.filter(service => allowed.has(service.id));
  }
  return ["hair", "nails", "makeup", "lashes", "skin"].flatMap((category) =>
    servicesFor(audience, category as Parameters<typeof servicesFor>[1]),
  );
}
export function validateBeautySetup(input: BeautySetup): BeautySetup {
  const fail = (message: string): never => {
    throw Error(message);
  };
  if (
    !input ||
    !["women", "men"].includes(input.audience) ||
    !Array.isArray(input.staff) ||
    !Array.isArray(input.serviceIds) ||
    !Array.isArray(input.disabledServiceIds) ||
    !Array.isArray(input.calendars) ||
    input.staff.length > 100 ||
    input.calendars.length > 100
  )
    fail("اطلاعات نوبت دهی معتبر نیست.");
  const accepted = input.audiences || [input.audience];
  if(!Array.isArray(accepted) || !accepted.length || accepted.length>2 || new Set(accepted).size!==accepted.length || accepted.some(a=>!["women","men"].includes(a)) || !accepted.includes(input.audience)) fail("نوع پذیرش سالن معتبر نیست.");
  const options = beautyServiceOptions(accepted);
  const unique = (list: unknown): list is string[] =>
    Array.isArray(list) &&
    list.every((v) => typeof v === "string" && v.length <= 100) &&
    new Set(list).size === list.length;
  if (
    !unique(input.serviceIds) ||
    !input.serviceIds.every((id) => options.some((s) => s.id === id)) ||
    !unique(input.disabledServiceIds) ||
    !input.disabledServiceIds.every((id) => input.serviceIds.includes(id))
  )
    fail("خدمات انتخاب شده معتبر نیستند.");
  if (
    !input.staff.every(
      (s) =>
        s &&
        /^staff-[a-f0-9-]{36}$/.test(s.id) &&
        typeof s.name === "string" &&
        s.name.trim().length >= 2 &&
        s.name.length <= 80 &&
        typeof s.active === "boolean",
    ) ||
    new Set(input.staff.map((s) => s.id)).size !== input.staff.length
  )
    fail("نام متخصص را بررسی کن.");
  if (
    new Set(input.calendars.map((c) => c?.id)).size !== input.calendars.length
  )
    fail("شناسه تقویم تکراری است.");
  const calendars = input.calendars.map((c) => {
    if (
      !c ||
      !/^calendar-[a-f0-9-]{36}$/.test(c.id) ||
      typeof c.name !== "string" ||
      !c.name.trim() ||
      c.name.length > 80 ||
      !unique(c.staffIds) ||
      !c.staffIds.length ||
      !c.staffIds.every((id) => input.staff.some((s) => s.id === id)) ||
      !unique(c.serviceIds) ||
      (!input.scheduleMode && !c.serviceIds.length) ||
      !c.serviceIds.every((id) => input.serviceIds.includes(id)) ||
      !Array.isArray(c.rows) ||
      !c.rows.length ||
      c.rows.length > 96 ||
      !validDate(c.from) ||
      !validDate(c.to) ||
      c.to < c.from
    )
      fail("نام تقویم، متخصص و نوع خدمت را بررسی کن.");
    if(c.rows.some(r=>!r || !Array.isArray(r.days) || !r.days.length || new Set(r.days).size!==r.days.length || r.days.some(d=>!Number.isInteger(d)||d<0||d>6) || (r.dayPrices && Object.entries(r.dayPrices).some(([d,p])=>!r.days.includes(Number(d))||!Number.isSafeInteger(p)||p<=0)))) fail("روزهای هفته و قیمت هر بازه را بررسی کن.");
    validateWeeklyProgram(input.scheduleMode ? c.rows.map(r=>({...r,price:1,dayPrices:undefined})) : c.rows);
    return {
      id: c.id,
      name: c.name.trim(),
      staffIds: [...c.staffIds],
      serviceIds: [...c.serviceIds],
      rolling: true,
      from: c.from,
      to: c.to,
      rows: c.rows.map((r) => ({
        start: r.start,
        end: r.end,
        price: r.price,
        days: [...r.days],
        ...(r.dayPrices ? { dayPrices: { ...r.dayPrices } } : {}),
      })),
    };
  });
  // Parallel offerings are allowed across services, but a specialist/service
  // pair cannot have two conflicting prices or intervals on the same weekday.
  for(const person of input.staff)for(const serviceId of input.serviceIds){
    const rows=calendars.filter(c=>c.staffIds.includes(person.id)&&c.serviceIds.includes(serviceId)).flatMap(c=>c.rows);
    if(!input.scheduleMode && rows.length)validateWeeklyProgram(rows);
  }
  const offerings=input.offerings || [];
  if(!Array.isArray(offerings)||offerings.length>1000||offerings.some(o=>!o||!input.serviceIds.includes(o.serviceId)||!input.staff.some(p=>p.id===o.staffId)||!Number.isSafeInteger(o.price)||o.price<=0||o.price>100000000||!Number.isInteger(o.duration)||o.duration<5||o.duration>720||o.duration%5!==0)||new Set(offerings.map(o=>o.staffId+"/"+o.serviceId)).size!==offerings.length)fail("قیمت و مدت هر خدمت و متخصص را بررسی کن؛ مدت باید مضربی از ۵ دقیقه باشد.");
  for(const offering of offerings){if(offering.priceRules){if(!Array.isArray(offering.priceRules)||offering.priceRules.length>40)fail('بازه‌های قیمت معتبر نیستند.');if(offering.priceRules.some(r=>!r||!Array.isArray(r.days)||new Set(r.days).size!==r.days.length||r.days.some(d=>!Number.isInteger(d)||d<0||d>6)||!Number.isSafeInteger(r.price)||r.price>100000000))fail('روزها و مبلغ بازه قیمت را بررسی کن.');validateWeeklyProgram(offering.priceRules);}}
  if(input.scheduleMode && input.scheduleMode!=="working-hours")fail("نوع برنامه معتبر نیست.");
  if(input.scheduleMode)for(const person of input.staff){const rows=calendars.filter(c=>c.staffIds.includes(person.id)).flatMap(c=>c.rows);if(rows.length)validateWeeklyProgram(rows.map(r=>({...r,price:1,dayPrices:undefined})));}
  return {
    ...(input.scheduleMode ? {scheduleMode:input.scheduleMode} : {}),
    ...(input.offerings ? {offerings:offerings.map(o=>({...o}))} : {}),
    ...(input.nailExtras !== undefined ? {nailExtras:validateNailExtras(input.nailExtras,input.serviceIds)} : {}),
    ...(input.audiences ? {audiences:[...accepted]} : {}),
    audience: input.audience,
    staff: input.staff.map((s) => ({
      id: s.id,
      name: s.name.trim(),
      active: s.active,
    })),
    serviceIds: [...input.serviceIds],
    disabledServiceIds: [...input.disabledServiceIds],
    calendars,
  };
}

// Convert legacy rows to staff working windows only when the owner saves the new schedule.
export function workingCalendars(setup:BeautySetup):BeautyCalendar[]{
 if(setup.scheduleMode)return setup.calendars;
 const used=new Set<string>();
 return setup.staff.flatMap(person=>{
  const source=setup.calendars.filter(c=>c.staffIds.includes(person.id));if(!source.length)return [];
  const grouped=new Map<string,WeeklySlot>();
  for(let day=0;day<7;day++){
   const ranges=source.flatMap(c=>c.rows.filter(r=>r.days.includes(day)).map(r=>({start:r.start,end:r.end}))).sort((a,b)=>a.start.localeCompare(b.start));
   const merged:{start:string;end:string}[]=[];
   for(const r of ranges){const last=merged.at(-1);if(last&&r.start<=last.end){if(r.end>last.end)last.end=r.end;}else merged.push({...r});}
   for(const r of merged){const key=r.start+'/'+r.end;const row=grouped.get(key)||{...r,price:0,days:[]};row.days.push(day);grouped.set(key,row);}
  }
  let id=source[0].id;if(used.has(id))id='calendar-'+person.id.slice(6);used.add(id);
  return [{...source[0],id,name:'برنامه '+person.name,staffIds:[person.id],serviceIds:[],rows:[...grouped.values()]}];
 });
}
