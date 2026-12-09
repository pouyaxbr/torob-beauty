"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Icon from "../discovery/icon";
import { validCoordinate } from "../../lib/booking/location";
export default function LocationMap({
  point,
  onPick,
  readOnly = false,
}: {
  point: [number, number] | null;
  onPick?: (p: [number, number]) => void;
  readOnly?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null),
    shell = useRef<HTMLDialogElement>(null),
    map = useRef<L.Map | null>(null),
    marker = useRef<L.Marker | null>(null),
    userMarker = useRef<L.CircleMarker | null>(null);
  const callback = useRef(onPick);
  callback.current = onPick;
  const selectedPoint = useRef(point);
  selectedPoint.current = point;
  const mounted = useRef(false),
    expandedRef = useRef(false);
  const [expanded, setExpanded] = useState(false),
    [compact, setCompact] = useState(false),
    [locating, setLocating] = useState(false),
    [notice, setNotice] = useState("");
  const scrollPosition = useRef({ top: 0, left: 0 });
  function closeExpanded() {
    shell.current?.close();
    shell.current?.show();
    expandedRef.current = false;
    setExpanded(false);
    requestAnimationFrame(() => {
      map.current?.invalidateSize();
      if (selectedPoint.current)
        map.current?.panTo(selectedPoint.current, { animate: false });
      window.scrollTo({ ...scrollPosition.current, behavior: "instant" });
    });
  }
  function expand() {
    scrollPosition.current = { top: window.scrollY, left: window.scrollX };
    shell.current?.close();
    shell.current?.showModal();
    expandedRef.current = true;
    setExpanded(true);
  }
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  useEffect(() => {
    if (!element.current) return;
    mounted.current = true;
    const mq = matchMedia("(max-width:600px)");
    const m = L.map(element.current, {
      scrollWheelZoom: false,
      dragging: !mq.matches,
      touchZoom: true,
      zoomControl: false,
      minZoom: 10,
      maxZoom: 19,
    }).setView(point || [35.73, 51.41], 12);
    map.current = m;
    L.control.zoom({ position: "bottomleft" }).addTo(m);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => {
      if (mq.matches && !expandedRef.current) {
        setNotice(readOnly ? "برای جابه جایی نقشه، «استفاده از نقشه» را بزن." : "برای انتخاب موقعیت، «استفاده از نقشه» را بزن.");
        return;
      }
      if (!readOnly) callback.current?.([e.latlng.lat, e.latlng.lng]);
    });
    let lastPinch = 0;
    const onPinch = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (performance.now() - lastPinch < 100) return;
      lastPinch = performance.now();
      m.setZoomAround(
        m.mouseEventToContainerPoint(event),
        Math.max(
          m.getMinZoom(),
          Math.min(m.getMaxZoom(), m.getZoom() + (event.deltaY < 0 ? 1 : -1)),
        ),
        { animate: false },
      );
    };
    const canvas = element.current;
    canvas.addEventListener("wheel", onPinch, { passive: false });
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(canvas);
    return () => {
      mounted.current = false;
      canvas.removeEventListener("wheel", onPinch);
      observer.disconnect();
      m.remove();
      map.current = null;
      marker.current = null;
      userMarker.current = null;
    };
  }, []);
  useEffect(() => {
    const mq = matchMedia("(max-width:600px)");
    function update() {
      setCompact(mq.matches);
      const allow = !mq.matches || expanded;
      if (allow) {
        map.current?.dragging.enable();
        if (!readOnly) marker.current?.dragging?.enable();
      } else {
        map.current?.dragging.disable();
        marker.current?.dragging?.disable();
      }
      map.current?.touchZoom.enable();
    }
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [expanded, point]);
  useEffect(() => {
    const m = map.current;
    if (!m || !point) return;
    if (!marker.current) {
      marker.current = L.marker(point, {
        draggable:
          !readOnly && (!matchMedia("(max-width:600px)").matches || expandedRef.current),
        title: "موقعیت سالن",
        alt: "پین موقعیت سالن",
        icon: L.divIcon({
          className: "mx-location-pin",
          html: '<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="M16 39C12 33 2 24 2 16a14 14 0 1 1 28 0c0 8-10 17-14 23Z" fill="var(--accent, #464a91)" stroke="white" stroke-width="2"/><circle cx="16" cy="16" r="5" fill="white"/></svg>',
          iconSize: [32, 40],
          iconAnchor: [16, 40],
        }),
      }).addTo(m);
      marker.current.on("dragend", () => {
        const p = marker.current!.getLatLng();
        const next: [number, number] = [p.lat, p.lng];
        if (!validCoordinate(next)) {
          if (selectedPoint.current)
            marker.current!.setLatLng(selectedPoint.current);
          setNotice("فعلا محل سالن را داخل تهران انتخاب کن.");
          return;
        }
        callback.current?.(next);
      });
    } else marker.current.setLatLng(point);
    if (readOnly) m.setView(point, 14);
  }, [point]);
  function locate() {
    if (!isSecureContext) {
      setNotice("برای دریافت موقعیت، صفحه را با HTTPS یا localhost باز کن.");
      return;
    }
    if (!navigator.geolocation) {
      setNotice("دریافت موقعیت در این مرورگر در دسترس نیست.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (!mounted.current || !map.current) return;
        setLocating(false);
        const location: [number, number] = [
          p.coords.latitude,
          p.coords.longitude,
        ];
        userMarker.current?.remove();
        userMarker.current = L.circleMarker(location, {
          radius: 9,
          color: "white",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
          .addTo(map.current)
          .bindTooltip("موقعیت شما");
        map.current.setView(location, 14);
        setNotice(readOnly ? "موقعیت شما مشخص شد." : "موقعیت شما مشخص شد؛ محل سالن را جدا روی نقشه انتخاب کن.");
      },
      (error) => {
        if (!mounted.current) return;
        setLocating(false);
        setNotice(
          error.code === 1
            ? "دسترسی به موقعیت داده نشد؛ محل سالن را روی نقشه انتخاب کن."
            : "موقعیت دریافت نشد؛ دوباره تلاش کن یا محل سالن را روی نقشه انتخاب کن.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }
  return (
    <dialog
      open
      ref={shell}
      className={"mx-location-shell" + (expanded ? " is-expanded" : "")}
      role={expanded ? "dialog" : "region"}
      aria-label={readOnly ? "موقعیت سالن روی نقشه" : "انتخاب موقعیت سالن روی نقشه تهران"}
      onCancel={(e) => {
        e.preventDefault();
        closeExpanded();
      }}
    >
      <div ref={element} className="mx-location-map" />
      <button
        type="button"
        className="mx-map-expand"
        onClick={expanded ? closeExpanded : expand}
      >
        <Icon name={expanded ? "minimize" : "maximize"} size={18} />
        {expanded ? "بستن نقشه" : compact ? "استفاده از نقشه" : "تمام صفحه"}
      </button>
      <button
        type="button"
        className="mx-map-locate"
        disabled={locating}
        onClick={locate}
      >
        <Icon name="location" size={17} />
        {locating ? "در حال دریافت..." : "موقعیت من"}
      </button>
      {notice && (
        <p role="status" className="mx-map-notice">
          {notice}
        </p>
      )}
    </dialog>
  );
}
