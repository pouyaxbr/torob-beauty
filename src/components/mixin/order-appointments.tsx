import type {Venue} from '../../lib/booking/catalog';
import type { ManagedSlot } from '../../lib/booking/demo-inventory';
import {dateLabel,number,price} from '../../lib/booking/catalog';
import {beautyResource} from '../../lib/beauty/appointments';
import {beautyServiceOptions,beautySetup} from '../../lib/beauty/mixin';
import CategoryIcon from '../beauty/category-icon';
import Icon from '../discovery/icon';
export type OrderAppointment={id?:string;name?:string;date:string;time:string;duration:number;amount?:number;extras?:ManagedSlot["extras"];cancelled?:boolean;onEdit?:()=>void;onRemove?:()=>void};
export default function OrderAppointments({items,venue}:{items:OrderAppointment[];venue:Venue}){
 return <section className="mx-order-overview mx-unified-appointments">{items.map((item,index)=>{const service=beautyServiceOptions(beautySetup(venue.beauty).audiences||beautySetup(venue.beauty).audience).find(s=>s.id===beautyResource(item.id||'')?.serviceId);return <div className="mx-order-appointment" key={item.id+item.date+item.time+index}>{index>0&&<hr/>}<div className="mx-order-heading">{venue.beauty?<CategoryIcon category={service?.category||'hair'} size={24}/>:<Icon name="field" size={24}/>}<h3>{item.name}</h3>{item.cancelled&&<span className="mx-badge mx-slot-tag closed">لغو شده</span>}</div><div className="mx-order-when"><span><Icon name="calendar" size={18}/>{dateLabel(item.date)}</span><span><Icon name="clock" size={18}/><bdi>{item.time.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d])}</bdi></span></div>{!!item.extras?.length&&<ul className="mx-order-appointment-extras">{item.extras.map(extra=><li key={extra.id}>
  {extra.name}{extra.unit==="each"&&<span> ({number(extra.quantity)})</span>}
</li>)}</ul>}{item.amount!==undefined&&<strong className="mx-order-item-price">{price(item.amount)}</strong>}{(item.onEdit||item.onRemove)&&<div className="mx-order-secondary-actions">
  {item.onEdit&&<button type="button" className="mx-outline" onClick={item.onEdit}><Icon name="edit" size={18}/>ویرایش نوبت</button>}
  {item.onRemove&&<button type="button" className="mx-outline mx-session-danger" onClick={item.onRemove}><Icon name="trash" size={18}/>حذف نوبت</button>}
</div>}</div>;})}</section>;
}
