"use client";
import { useEffect, type RefObject } from "react";

/** Fit the minimum controls first; optional labels and empty space never decide the row. */
export function useResponsiveRibbon(
  headerRef: RefObject<HTMLElement | null>,
  active: boolean,
  contentKey: string,
) {
  useEffect(() => {
    const header = headerRef.current;
    const ribbon = header?.querySelector<HTMLElement>(".header-discovery");
    const crumb = ribbon?.querySelector<HTMLElement>(".summary-choices");
    const inner = header?.querySelector<HTMLElement>(".header-inner");
    const brand = header?.querySelector<HTMLElement>(".discovery-brand");
    const actions = header?.querySelector<HTMLElement>(".header-actions");
    const nav = ribbon?.querySelector<HTMLElement>(".booking-date-nav");
    if (
      !active ||
      !header ||
      !ribbon ||
      !crumb ||
      !inner ||
      !brand ||
      !actions ||
      !nav
    )
      return;
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      const style = getComputedStyle(inner);
      const width =
        inner.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const crumbStyle = getComputedStyle(crumb);
      const crumbWidth =
        Array.from(crumb.children).reduce(
          (s, e) => s + e.getBoundingClientRect().width,
          0,
        ) +
        (parseFloat(crumbStyle.columnGap) || 0) * (crumb.children.length - 1);
      const short = nav.querySelector<HTMLElement>(".date-short-label")!;
      const weekday = nav.querySelector<HTMLElement>(".date-weekday")!;
      const labels = Array.from(
        nav.querySelectorAll<HTMLElement>(".date-neighbor-label"),
      );
      const shortTrigger =
        Math.ceil(short.getBoundingClientRect().width) + 18 + 6;
      const fullTrigger = shortTrigger + weekday.scrollWidth + 4;
      const compactSide = 22;
      const labeledSide =
        Math.ceil(Math.max(...labels.map((e) => e.scrollWidth))) + 16 + 4;
      const minGap = 8,
        groupMin = 16,
        paddingAndBorder = 18;
      const minimum =
        shortTrigger + 2 * compactSide + paddingAndBorder + 2 * minGap;
      const withWeekday =
        fullTrigger + 2 * compactSide + paddingAndBorder + 2 * minGap;
      const full =
        fullTrigger + 2 * labeledSide + paddingAndBorder + 2 * minGap;
      const outerGap = parseFloat(style.columnGap) || 24;
      const topGap =
        width -
        brand.getBoundingClientRect().width -
        actions.getBoundingClientRect().width -
        2 * outerGap;
      const inline = topGap >= crumbWidth + minimum + groupMin;
      const paired = !inline && width >= crumbWidth + minimum + groupMin;
      const room =
        inline || paired
          ? (inline ? topGap : width) - crumbWidth - groupMin
          : width;
      const showWeekday = room >= withWeekday;
      const showNeighbors = room >= full;
      const base = showNeighbors ? full : showWeekday ? withWeekday : minimum;
      const maxGap = inline ? 48 : 64;
      const target = Math.min(
        room,
        inline ? 360 : 448,
        base + 2 * (maxGap - minGap),
      );
      const groupGap = Math.min(32, groupMin + Math.max(0, room - target));
      header.classList.toggle("is-inline-ribbon", inline);
      header.classList.toggle("has-adaptive-ribbon", paired);
      ribbon.style.setProperty("--date-width", `${target}px`);
      ribbon.style.setProperty(
        "--date-side-width",
        `${showNeighbors ? labeledSide : compactSide}px`,
      );
      ribbon.style.setProperty("--ribbon-group-gap", `${groupGap}px`);
      ribbon.style.setProperty("--weekday-reveal", showWeekday ? "1" : "0");
      ribbon.style.setProperty("--neighbor-reveal", showNeighbors ? "1" : "0");
    };
    measure();
    let previous = "";
    const observer = new ResizeObserver(() => {
      const signature = [inner, brand, actions]
        .map((e) => e.getBoundingClientRect().width)
        .join(":");
      if (signature !== previous) {
        previous = signature;
        measure();
      }
    });
    [inner, brand, actions].forEach((e) => observer.observe(e));
    void document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener("resize", measure);
      header.classList.remove("is-inline-ribbon", "has-adaptive-ribbon");
    };
  }, [headerRef, active, contentKey]);
}
