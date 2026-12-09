"use client";
import {useState} from 'react';
import type {Venue} from '../../lib/booking/catalog';
import {number} from '../../lib/booking/catalog';
import {beautySetup,workingCalendars,type BeautyCalendar as Program} from '../../lib/beauty/mixin';
import {rollingCalendarDates,weekdays,type WeeklySlot} from '../../lib/booking/calendar';
import type {InventoryAction} from '../../lib/booking/inventory-actions';
import {Choice,TimeInput} from './controls';
import Modal,{ConfirmDialog,FormActions} from './modal';
import Icon from '../discovery/icon';
import {persianDigits} from '../../lib/shared/numbers';
import {requestId} from '../../lib/shared/request-id';
export default function BeautyCalendar({venue,pending,onSave,onSettings,onStaff,onServices}:{venue:Venue;pending:boolean;onSave:(a:InventoryAction,m:string)=>Promise<boolean>;onSettings:()=>void;onStaff:()=>void;onServices:()=>void}){
 const setup=beautySetup(venue.beauty),programs=workingCalendars(setup);
 const [editing,setEditing]=useState<Program|null>(null),[open,setOpen]=useState(false),[staff,setStaff]=useState(''),[rows,setRows]=useState<WeeklySlot[]>([]),[deleting,setDeleting]=useState<Program|null>(null);
 const begin=(c?:Program)=>{setEditing(c||null);setStaff(c?.staffIds[0]||setup.staff.find(p=>!programs.some(c=>c.staffIds.includes(p.id)))?.id||setup.staff[0]?.id||'');setRows(c?.rows.map(r=>({...r,days:[...r.days]}))||[{start:'08:00',end:'20:00',price:0,days:[6,0,1,2,3,4]}]);setOpen(true);};
 const save=async(calendars:Program[])=>onSave({type:'beauty-setup',venueId:venue.id,setup:{...setup,scheduleMode:'working-hours',offerings:setup.offerings||[],calendars}},'ساعت کاری ذخیره شد؛ رزروهای قبلی حفظ شدند.');
 const patch=(i:number,p:Partial<WeeklySlot>)=>setRows(rows.map((r,j)=>i===j?{...r,...p}:r));
 return <>
 <div className="mx-calendar-window"><Icon name="calendar" size={20}/><div><strong>رزرو تا {number(venue.bookingWindowDays||14)} روز آینده</strong><p>طبق تنظیمات سالن، این بازه هر روز جلو می‌رود.</p></div><button className="mx-outline" onClick={onSettings}><Icon name="settings" size={18}/>تغییر تنظیمات</button></div>
 <div className="mx-panel-title mx-calendar-title"><h2>تقویم‌ها</h2><span className="mx-badge mx-calendar-count">{number(programs.length)} برنامه</span><button className="mixin-primary" onClick={()=>setup.staff.length?begin():onStaff()}><Icon name="plus" size={18}/>افزودن برنامه</button></div>
 {!setup.scheduleMode&&programs.length>0&&<div className="beauty-information"><strong>تقویم‌ها بر اساس ساعت کاری متخصص تنظیم می‌شوند</strong><p>بازه ۸ تا ۲۰ یعنی ساعت کاری. مدت هر نوبت از خدمت می‌آید. با ذخیره برنامه، این روش برای سالن فعال می‌شود؛ رزروهای قبلی حفظ می‌شوند.</p><button className="text-button" onClick={onServices}>تنظیم قیمت و مدت خدمات</button></div>}
 {!programs.length&&<section className="mixin-panel mx-empty"><Icon name="calendar" size={38}/><h3>ساعت کاری متخصصان را مشخص کن</h3><p>روزها و ساعت حضور هر نفر را ثبت کن؛ نیازی به ساختن تک‌تک نوبت‌ها نیست.</p><button className="mixin-primary" onClick={()=>setup.staff.length?begin():onStaff()}><Icon name="plus" size={18}/>{setup.staff.length?'افزودن برنامه':'افزودن متخصص'}</button></section>}
 <div className="mx-calendar-list">{programs.map(c=><article className="mx-calendar-card" key={c.id}><header><h3>{c.name}</h3></header><div className="mx-calendar-preview">{c.rows.map((r,i)=><div key={i}><div><strong className="mx-calendar-time-range" dir="rtl"><bdi dir="ltr">{persianDigits(r.start)}</bdi><span>تا</span><bdi dir="ltr">{persianDigits(r.end)}</bdi></strong><span>{weekdays.filter(d=>r.days.includes(d.id)).map(d=>d.label).join('، ')}</span></div></div>)}</div><footer><button className="mx-outline" onClick={()=>begin(c)}><Icon name="edit" size={18}/>ویرایش برنامه</button><button className="mx-outline mx-calendar-delete-action" aria-label={'حذف '+c.name} onClick={()=>setDeleting(c)}><Icon name="trash" size={18}/></button></footer></article>)}</div>
 <Modal open={open} title={editing?'ویرایش ساعت کاری':'افزودن ساعت کاری'} busy={pending} onClose={()=>setOpen(false)}><form className="mx-editor-form" onSubmit={async e=>{e.preventDefault();const dates=rollingCalendarDates(venue.bookingWindowDays||14);const program:Program={id:editing?.id||'calendar-'+requestId(),name:'برنامه '+setup.staff.find(p=>p.id===staff)?.name,staffIds:[staff],serviceIds:[],rolling:true,from:dates[0],to:dates.at(-1)!,rows:rows.map(r=>({...r,price:0,dayPrices:undefined}))};if(await save([...programs.filter(c=>c.id!==editing?.id),program]))setOpen(false);}}>
 <fieldset><legend>متخصص</legend><div className="mx-choice-row">{setup.staff.map(p=><Choice key={p.id} selected={staff===p.id} disabled={programs.some(c=>c.id!==editing?.id&&c.staffIds.includes(p.id))} onClick={()=>setStaff(p.id)}>{p.name}</Choice>)}</div></fieldset>
 <p className="mx-muted">ساعت حضور را وارد کن؛ برای استراحت، دو بازه جدا بساز. مثلا ۸ تا ۱۳ و ۱۴ تا ۲۰.</p>
 {rows.map((r,i)=><section key={i} className="mx-working-row"><div className="mx-form-grid"><label>از ساعت<TimeInput required value={r.start} onValue={start=>patch(i,{start})}/></label><label>تا ساعت<TimeInput required value={r.end} onValue={end=>patch(i,{end})} endOfDay/></label></div><div className="mx-choice-row">{weekdays.map(d=><Choice key={d.id} selected={r.days.includes(d.id)} onClick={()=>patch(i,{days:r.days.includes(d.id)?r.days.filter(v=>v!==d.id):[...r.days,d.id]})}>{d.label}</Choice>)}</div><button type="button" className="mx-outline mx-calendar-delete-action" disabled={rows.length===1} aria-label="حذف بازه کاری" onClick={()=>setRows(rows.filter((_,j)=>j!==i))}><Icon name="trash" size={18}/></button></section>)}
 <button className="mx-outline" type="button" disabled={rows.at(-1)?.end==='24:00'} onClick={()=>{const start=rows.at(-1)?.end||'14:00',end=Math.min(1440,Number(start.slice(0,2))*60+Number(start.slice(3))+120);setRows([...rows,{start,end:String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0'),price:0,days:[...(rows.at(-1)?.days||[])]}]);}}><Icon name="plus" size={18}/>افزودن بازه کاری</button>
 <FormActions label="ذخیره برنامه" pending={pending} disabled={!staff||rows.some(r=>!r.days.length)} onCancel={()=>setOpen(false)}/></form></Modal>
 <ConfirmDialog open={!!deleting} title="حذف برنامه" label="حذف برنامه" message="ساعت کاری حذف می‌شود؛ رزروهای ثبت‌شده باقی می‌مانند." pending={pending} onClose={()=>setDeleting(null)} onConfirm={async()=>{if(deleting&&await save(programs.filter(c=>c.id!==deleting.id)))setDeleting(null);}}/>
 </>;
}
