"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Show whole items and reserve the exact width of the remaining-item label. */
export default function FitItems({
  items,
  label,
  className,
  itemClassName = "",
  more,
}: {
  items: { id: string; content: ReactNode }[];
  label?: string;
  className: string;
  itemClassName?: string;
  more: (count: number) => string;
}) {
  const shell = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(items.length);
  useLayoutEffect(() => {
    let active = true;
    function update() {
      if (!active || !shell.current || !measure.current) return;
      const row = measure.current;
      const widths = Array.from(
        row.querySelectorAll<HTMLElement>(".fit-item"),
      ).map((e) => e.getBoundingClientRect().width);
      const remaining = Array.from(
        row.querySelectorAll<HTMLElement>(".fit-more"),
      ).map((e) => e.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const labelWidth =
        row.querySelector(".fit-label")?.getBoundingClientRect().width ?? 0;
      const available = shell.current.clientWidth;
      let used = label ? labelWidth + gap : 0;
      let visible = 0;
      for (let i = 0; i < widths.length; i++) {
        const next = used + widths[i];
        const rest = widths.length - i - 1;
        if (next + (rest ? gap + remaining[rest - 1] : 0) > available) break;
        visible = i + 1;
        used = next + gap;
      }
      setCount(visible);
    }
    update();
    const observer = new ResizeObserver(update);
    if (shell.current) observer.observe(shell.current);
    document.fonts.ready.then(update);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [items, label, more]);
  return (
    <div className="fit-items-shell" ref={shell}>
      <div className={className + " fit-items"}>
        {label && <small className="attribute-label fit-label">{label}</small>}
        {items.slice(0, count).map((item) => (
          <span className={"fit-item " + itemClassName} key={item.id}>
            {item.content}
          </span>
        ))}
        {count < items.length && (
          <small className="fit-more">{more(items.length - count)}</small>
        )}
      </div>
      <div
        ref={measure}
        className={className + " fit-items fit-measure"}
        aria-hidden="true"
      >
        {label && <small className="attribute-label fit-label">{label}</small>}
        {items.map((item) => (
          <span className={"fit-item " + itemClassName} key={item.id}>
            {item.content}
          </span>
        ))}
        {items.map((_, i) => (
          <small className="fit-more" key={i}>
            {more(i + 1)}
          </small>
        ))}
      </div>
    </div>
  );
}
