"use client";
import { useEffect, useRef, useState, useId } from "react";
import Icon from "../discovery/icon";
export default function OrderMenu({
  orderNumber,
  editable,
  onSelect,
}: {
  orderNumber: string;
  editable: boolean;
  onSelect: (mode: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [above, setAbove] = useState(false),
    root = useRef<HTMLDivElement>(null),
    id = useId();
  useEffect(() => {
    if (!open) return;
    root.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
      ?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="mx-order-menu-control"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          root.current?.querySelector("button")?.focus();
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          if (!open) {
            setOpen(true);
            return;
          }
          const items = [
              ...root.current!.querySelectorAll<HTMLButtonElement>(
                '[role="menuitem"]',
              ),
            ],
            current = items.indexOf(
              document.activeElement as HTMLButtonElement,
            ),
            next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? items.length - 1
                  : (current +
                      (event.key === "ArrowDown" ? 1 : items.length - 1)) %
                    items.length;
          items[next]?.focus();
        }
      }}
    >
      <button
        className="mx-outline mx-order-more"
        type="button"
        aria-label={"گزینه های سفارش " + orderNumber}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          setAbove(
            innerHeight - event.currentTarget.getBoundingClientRect().bottom <
              170,
          );
          setOpen(!open);
        }}
      >
        <Icon name="dots" size={20} />
      </button>
      {open && (
        <div
          role="menu"
          id={id}
          className={"mx-order-action-menu" + (above ? " opens-above" : "")}
        >
          {[
            { id: "view", label: "مشاهده اطلاعات", icon: "orders" as const },
            ...(editable
              ? [
                  { id: "edit", label: "ویرایش سفارش", icon: "edit" as const },
                  { id: "cancel", label: "لغو سفارش", icon: "close" as const },
                ]
              : []),
          ].map((item) => (
            <button
              type="button"
              role="menuitem"
              key={item.id}
              className={item.id === "cancel" ? "danger" : ""}
              onClick={() => {
                setOpen(false);
                onSelect(item.id);
              }}
            >
              <Icon name={item.icon} size={18} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
