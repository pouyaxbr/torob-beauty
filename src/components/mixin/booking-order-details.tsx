"use client";
import {useState} from "react";
import type {BookingOrder} from "../../lib/beauty/booking-orders";
import {price, type Venue} from "../../lib/booking/catalog";
import {orderTotal, paymentLabels, paymentStatus} from "../../lib/booking/orders";
import type {DemoInventory} from "../../lib/booking/demo-inventory";
import type {InventoryAction} from "../../lib/booking/inventory-actions";
import ReservationEditor from "./reservation-editor";
import OrderDetails, {CancelOrder} from "./order-details";
import OrderAppointments from "./order-appointments";
import Icon from "../discovery/icon";
import {todayTehran} from "../../lib/booking/calendar";
import {ConfirmDialog} from "./modal";
import type {Order} from "../../lib/booking/orders";

export default function BookingOrderDetails({order, venue, data, pending, mode, onSave, onClose}:{
  order: BookingOrder;
  venue: Venue;
  data: DemoInventory;
  pending: boolean;
  mode: string;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState("");
  const [removing, setRemoving] = useState<Order | null>(null);
  const active = order.items.filter(item=>item.orderStatus!=="cancelled");
  const adding = editing === "new";
  const item = adding && active[0] ? {...active[0],
    date: active[0].date < todayTehran() ? todayTehran() : active[0].date,
    time:"", source:"onsite" as const, payment:undefined, discount:undefined, extras:[],
  } : order.items.find(i => i.orderNumber === editing);
  if (item) return <>
    <button type="button" className="mx-outline mx-order-back" disabled={pending} onClick={()=>setEditing("")}>
      <Icon name="chevron" size={16}/>بازگشت به نوبت‌های سفارش
    </button>
    <ReservationEditor slot={item} siblings={active.filter(other=>other!==item)} venue={venue}
      addToGroup={adding ? order.bookingGroup : undefined}
      data={data} pending={pending} onSave={onSave} onClose={onClose} onCancel={()=>setEditing("")}/>
  </>;

  if (mode === "cancel") return <CancelOrder slot={order} items={order.items} venue={venue}
    pending={pending} onSave={onSave} onClose={onClose}/>;

  if (mode === "edit") {
    const status = paymentStatus(order);
    return <div className="mx-order-detail-form mx-group-order-editor">
      <div className="mx-order-reference">
        <bdi dir="ltr">{order.orderNumber}</bdi>
        <span className={"mx-badge mx-payment-tag " + status}>{paymentLabels[status]}</span>
      </div>
      <section className="mx-order-section">
        <h3>نوبت‌های سفارش</h3>
        <OrderAppointments venue={venue} items={order.items.map(i=>({
          id:i.courtId, name:i.courtName, date:i.date, time:i.time, duration:i.duration,
          amount:orderTotal(i), extras:i.extras, cancelled:i.orderStatus==="cancelled",
          onEdit:i.orderStatus!=="cancelled"&&!i.fixture ? ()=>setEditing(i.orderNumber!) : undefined,
          onRemove:active.length>1&&i.orderStatus!=="cancelled"&&!i.fixture&&!i.payment?.received?()=>setRemoving(i):undefined,
        }))}/>
        {order.bookingGroup && active.length<6 && <button type="button" className="mx-outline"
          disabled={pending} onClick={()=>setEditing("new")}><Icon name="plus" size={18}/>افزودن نوبت</button>}
      </section>
      <dl className="mx-order-totals">
        <div><dt>مبلغ کل سفارش</dt><dd>{price(orderTotal(order))}</dd></div>
        <div><dt>مانده پرداخت سفارش</dt><dd>{order.payment ? price(orderTotal(order)-order.payment.received) : "نامشخص"}</dd></div>
      </dl>
      <ConfirmDialog open={!!removing} title="حذف نوبت" label="حذف نوبت" message="این نوبت از سفارش حذف و زمانش آزاد شود؟"
        pending={pending} onClose={()=>setRemoving(null)} onConfirm={async()=>{
          if (!removing?.orderNumber) return;
          const saved = await onSave({type:"update-order",venueId:venue.id,date:removing.date,courtId:removing.courtId,
            time:removing.time,orderNumber:removing.orderNumber,orderStatus:"cancelled"},"نوبت از سفارش حذف شد.");
          if (saved) setRemoving(null);
        }}/>
    </div>;
  }
  return <OrderDetails slot={order} items={order.items} venue={venue} pending={pending} onSave={onSave} onClose={onClose}/>;
}
