"use client";
import {useState} from 'react';
import type {BookingOrder} from '../../lib/beauty/booking-orders';
import type {Venue} from '../../lib/sport/catalog';
import {orderTotal} from '../../lib/sport/orders';
import type {DemoInventory} from '../../lib/sport/demo-inventory';
import type {InventoryAction} from '../../lib/sport/inventory-actions';
import ReservationEditor from './reservation-editor';
import {FormActions} from './modal';
import OrderDetails from './order-details';
import OrderAppointments from './order-appointments';
import Icon from '../sport/icon';
export default function BookingOrderDetails({order,venue,data,pending,mode,onSave,onClose}:{order:BookingOrder;venue:Venue;data:DemoInventory;pending:boolean;mode:string;onSave:(a:InventoryAction,m:string)=>Promise<boolean>;onClose:()=>void}){
 const [editing,setEditing]=useState('');
 const item=order.items.find(i=>i.orderNumber===editing);
 if(item)return <><button type="button" className="text-button" onClick={()=>setEditing('')}><Icon name="chevron" size={16}/>بازگشت به سفارش</button><ReservationEditor slot={item} venue={venue} data={data} pending={pending} onSave={onSave} onClose={onClose}/></>;
 if(mode==='cancel')return <form className="mx-order-detail-form" onSubmit={async e=>{e.preventDefault();if(await onSave({type:'cancel-booking-order',venueId:venue.id,groupId:order.bookingGroup!},'سفارش لغو شد.'))onClose();}}><strong dir="ltr">{order.orderNumber}</strong><p>{order.items.length.toLocaleString('fa-IR')} نوبت این سفارش لغو شوند؟</p>{(order.payment?.received||0)>0&&<p className="mx-muted">پیش از لغو، بازگشت وجه باید تعیین تکلیف شود. بازگشت خودکار وجه در این نمونه فعال نیست.</p>}<FormActions label="لغو سفارش" danger pending={pending} disabled={(order.payment?.received||0)>0} onCancel={onClose}/></form>;
 if(mode==='edit')return <OrderAppointments venue={venue} items={order.items.map(i=>({id:i.courtId,name:i.courtName,date:i.date,time:i.time,duration:i.duration,amount:orderTotal(i),cancelled:i.orderStatus==='cancelled',onEdit:i.orderStatus!=='cancelled'?()=>setEditing(i.orderNumber!):undefined}))}/>;
 return <OrderDetails slot={order} items={order.items} venue={venue} pending={pending} onSave={onSave} onClose={onClose}/>;
}
