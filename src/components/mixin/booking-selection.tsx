"use client";
import {useEffect,useId,useRef,useState} from 'react';
import Icon from '../sport/icon';
import {dateLabel,number,price} from '../../lib/sport/catalog';
export type SelectionLine={id:string;label:string;date:string;time:string;amount:number};
export default function BookingSelection({lines,onRemove}:{lines:SelectionLine[];onRemove:(id:string)=>void}){
 const [open,setOpen]=useState(false),id=useId(),root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);root.current?.querySelector('button')?.focus();}};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);};
 },[open]);
 return <div className="booking-selection" ref={root}>
  <button type="button" className="booking-selection-trigger" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><span>{number(lines.length)} نوبت انتخاب شده</span><Icon name="chevron" size={17} style={{transform:open?'rotate(90deg)':'rotate(-90deg)'}}/></button>
  {open&&<><div className="booking-selection-backdrop" aria-hidden="true" onPointerDown={()=>setOpen(false)}/><div className="booking-selection-lines" id={id} role="region" aria-label="نوبت‌های انتخاب شده">{lines.map(line=><div className="booking-selection-line" key={line.id}><div><strong>{line.label}</strong><span>{dateLabel(line.date)} - {line.time.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d])}</span><span>{price(line.amount)}</span></div><button type="button" className="mx-outline booking-selection-delete" aria-label={'حذف '+line.label} onClick={()=>onRemove(line.id)}><Icon name="trash" size={18}/></button></div>)}</div></>}
 </div>;
}
