"use client";

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "../discovery/icon";
import { dateLabel, number, price } from "../../lib/booking/catalog";

export type SelectionLine = {
  id: string;
  label: string;
  date: string;
  time: string;
  amount: number;
  extras?: { name: string; quantity: number }[];
};

export function BookingAppointmentLine({line, onRemove}: {
  line: SelectionLine;
  onRemove?: () => void;
}) {
  return (
    <div className="booking-selection-line">
      <div>
        <strong>{line.label}</strong>
        <span>{dateLabel(line.date)} - <bdi>{line.time.replace(/\d/g, digit => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)])}</bdi></span>
        {line.extras?.map((extra,index) => <span key={index}>{extra.name}{extra.quantity > 1 ? " × " + number(extra.quantity) : ""}</span>)}
        <strong>{price(line.amount)}</strong>
      </div>
      {onRemove && <button type="button" className="mx-outline booking-selection-delete" aria-label={"حذف " + line.label} onClick={onRemove}>
        <Icon name="trash" size={18} />
      </button>}
    </div>
  );
}

export default function BookingSelection({
  lines,
  onRemove,
  renderFooter,
}: {
  lines: SelectionLine[];
  onRemove: (id: string) => void;
  renderFooter: (collapse: () => void) => ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const expanded = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ pointerId:number; startY:number; distance:number } | null>(null);
  const suppressClick = useRef(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [closing,setClosing] = useState(false);
  const [footerHeight,setFooterHeight] = useState(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);


  useLayoutEffect(() => {
    if (!host) return;
    const pane = expanded.current?.closest(".booking-selection-expanded");
    const previous = trigger.current;
    const siblings = Array.from(host.children)
      .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== pane && !element.inert);
    siblings.forEach(element => { element.inert = true; });
    expanded.current?.focus({ preventScroll: true });
    const closeOnEscape = (event: Event) => {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      collapse();
    };
    host.addEventListener("keydown", closeOnEscape, true);
    host.addEventListener("cancel", closeOnEscape, true);
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      siblings.forEach(element => { element.inert = false; });
      host.removeEventListener("keydown", closeOnEscape, true);
      host.removeEventListener("cancel", closeOnEscape, true);
      previous?.focus({ preventScroll: true });
    };
  }, [host]);

  function finishCollapse() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setHost(null);
    setClosing(false);
  }

  function collapse() {
    drag.current = null;
    if (closeTimer.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishCollapse();
      return;
    }
    setClosing(true);
    closeTimer.current = setTimeout(finishCollapse, 230);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (closeTimer.current || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    drag.current = { pointerId:event.pointerId, startY:event.clientY, distance:0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gesture.distance = Math.max(0, event.clientY - gesture.startY);
    if (Math.abs(event.clientY - gesture.startY) >= 6) suppressClick.current = true;
    const pane = event.currentTarget.parentElement;
    if (pane && suppressClick.current) {
      pane.dataset.dragging = "";
      pane.style.setProperty("--selection-offset", `${gesture.distance}px`);
    }
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    drag.current = null;
    const pane = event.currentTarget.parentElement;
    pane?.removeAttribute("data-dragging");
    if (!cancelled && Math.max(gesture.distance, event.clientY - gesture.startY) >= 68) collapse();
    else pane?.style.removeProperty("--selection-offset");
  }

  const title = number(lines.length) + " نوبت انتخاب‌شده";
  return (
    <div className="booking-selection">
      <button
        ref={trigger}
        type="button"
        className="booking-selection-trigger"
        aria-expanded={Boolean(host)}
        aria-controls={host ? id : undefined}
        onClick={() => {
          const button = trigger.current;
          setFooterHeight(button?.closest(".booking-footer, .mx-client-booking-bar")?.getBoundingClientRect().height ?? 0);
          setHost(button?.closest<HTMLElement>(".venue-dialog, .mx-client-site") ?? null);
        }}
      >
        {title}
        <Icon name="chevron" size={17} style={{ transform: "rotate(-90deg)" }} />
      </button>
      {host && createPortal(
        <section id={id} className="booking-selection-expanded" aria-label="نوبت‌های انتخاب‌شده" data-closing={closing || undefined} style={{"--selection-footer-height":footerHeight+"px"} as CSSProperties}>
          <div className="booking-selection-window">
          <div className="booking-selection-sheet" onTransitionEnd={event=>{
            if (closing && event.target===event.currentTarget && event.propertyName==="translate") finishCollapse();
          }}>
          <button ref={expanded} type="button" className="booking-selection-expanded-header" aria-label={title + "، بستن"} aria-expanded="true" aria-controls={id} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag}
            onPointerCancel={event => finishDrag(event, true)}
            onLostPointerCapture={event => finishDrag(event, true)}
            onClick={event => {
              if (event.detail === 0 || !suppressClick.current) collapse();
              suppressClick.current = false;
            }}>
            <span>{title}<Icon name="chevron" size={17} style={{ transform: "rotate(90deg)" }} /></span>
            <Icon name="close" size={22} />
          </button>
          <div className="booking-selection-lines">
            {lines.map(line => <BookingAppointmentLine key={line.id} line={line} onRemove={()=>{
              if (lines.length === 1) finishCollapse();
              else expanded.current?.focus();
              onRemove(line.id);
            }} />)}
          </div>
          </div>
          </div>
          {renderFooter(finishCollapse)}
        </section>,
        host,
      )}
    </div>
  );
}
