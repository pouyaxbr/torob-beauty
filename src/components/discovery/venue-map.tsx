"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Icon from "./icon";
import { type Venue, number } from "../../lib/booking/catalog";
import type { Point } from "../../lib/booking/filters";

type MapVenue = Pick<Venue,"id"|"name"|"coordinate"|"rating"|"reviews"> & {external?: unknown};
type Pin = { venue: MapVenue; minimum: number };
export default function VenueMap({
  pins,
  selected,
  onSelect,
  onNotify,
  label = "نقشه باشگاه های ورزشی",
  fullScreen = false,
  onClose,
  noun = "مجموعه",
  locationOnly = false,
}: {
  label?: string;
  fullScreen?: boolean;
  onClose?: ()=>void;
  noun?:string;
  locationOnly?:boolean;
  pins: Pin[];
  selected: string | null;
  onSelect: (id: string) => void;
  onNotify: (message: string) => void;
}) {
  const element = useRef<HTMLDivElement>(null),
    shell = useRef<HTMLDialogElement>(null);
  const map = useRef<L.Map | null>(null),
    layer = useRef<L.LayerGroup | null>(null);
  const callbacks = useRef({ onSelect, onNotify });
  callbacks.current = { onSelect, onNotify };
  const userMarker = useRef<L.CircleMarker | null>(null),
    mounted = useRef(false);
  const [failed, setFailed] = useState(false),
    [locating, setLocating] = useState(false),
    [expanded, setExpanded] = useState(false);
  const [compactView, setCompactView] = useState(false);
  function closeExpanded() {
    if(fullScreen){onClose?.();return;}
    shell.current?.close();
    shell.current?.show();
    setExpanded(false);
  }
  function expand() {
    shell.current?.close();
    shell.current?.showModal();
    setExpanded(true);
  }
  useEffect(()=>{if(fullScreen)expand();},[fullScreen]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  useEffect(() => {
    const compact = window.matchMedia("(max-width: 600px)");
    function updateInteraction() {
      setCompactView(compact.matches);
      if (!map.current) return;
      if (compact.matches && !expanded) {
        map.current.dragging.disable();
        map.current.touchZoom.enable();
      } else {
        map.current.dragging.enable();
        map.current.touchZoom.enable();
      }
    }
    updateInteraction();
    compact.addEventListener("change", updateInteraction);
    return () => compact.removeEventListener("change", updateInteraction);
  }, [expanded]);
  function locate() {
    if (!window.isSecureContext) {
      callbacks.current.onNotify(
        "دریافت موقعیت به اتصال امن نیاز دارد؛ صفحه را با HTTPS یا localhost باز کن.",
      );
      return;
    }
    if (!navigator.geolocation) {
      callbacks.current.onNotify(
        "مرورگر به موقعیت مکانی دسترسی ندارد؛ محدوده را از فیلترها انتخاب کن.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mounted.current) return;
        setLocating(false);
        if (!map.current) return;
        const point: Point = [
          position.coords.latitude,
          position.coords.longitude,
        ];
        userMarker.current?.remove();
        userMarker.current = L.circleMarker(point, {
          radius: 9,
          color: "#fff",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
          .addTo(map.current)
          .bindTooltip("موقعیت شما");
        map.current.setView(point, 13);
        setLocating(false);
        callbacks.current.onNotify("موقعیت شما روی نقشه مشخص شد.");
      },
      (error) => {
        if (!mounted.current) return;
        setLocating(false);
        callbacks.current.onNotify(
          error.code === 1
            ? "دسترسی به موقعیت داده نشد؛ محدوده را از فیلترها انتخاب کن."
            : error.code === 3
              ? "دریافت موقعیت طول کشید؛ دسترسی موقعیت دستگاه را بررسی کن و دوباره بزن."
              : "مرورگر نتوانست موقعیت را دریافت کند؛ موقعیت دستگاه را روشن کن یا محدوده را از فیلترها انتخاب کن.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }
  useEffect(() => {
    if (!element.current) return;
    mounted.current = true;
    const instance = L.map(element.current, {
      scrollWheelZoom: false,
      dragging: !window.matchMedia("(max-width: 600px)").matches,
      touchZoom: true,
      zoomControl: false,
    }).setView([35.772, 51.4], 12);
    L.control.zoom({ position: "bottomleft" }).addTo(instance);
    let loaded = 0,
      errors = 0;
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 18,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    );
    tiles.on("tileload", () => {
      loaded++;
      setFailed(false);
    });
    tiles.on("tileerror", () => {
      if (!loaded && ++errors >= 3) setFailed(true);
    });
    tiles.addTo(instance);
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    // Trackpad pinching emits Ctrl+wheel in Chromium; ordinary scrolling remains page scrolling.
    let lastPinch = 0;
    const onPinchWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (performance.now() - lastPinch < 100) return;
      lastPinch = performance.now();
      const zoom = Math.max(
        instance.getMinZoom(),
        Math.min(
          instance.getMaxZoom(),
          instance.getZoom() + (event.deltaY < 0 ? 1 : -1),
        ),
      );
      instance.setZoomAround(instance.mouseEventToContainerPoint(event), zoom, {
        animate: false,
      });
    };
    const canvas = element.current;
    canvas.addEventListener("wheel", onPinchWheel, { passive: false });
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(element.current);
    return () => {
      canvas.removeEventListener("wheel", onPinchWheel);
      mounted.current = false;
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (!layer.current) return;
    layer.current.clearLayers();
    for (const { venue, minimum } of pins) {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "map-price" + (venue.id === selected ? " selected" : "");
      const name = document.createElement("strong");
      name.textContent = venue.name;
      const amount = document.createElement("span");
      if (minimum) {
        amount.append("از ");
        const value = document.createElement("b");
        value.textContent = number(minimum);
        amount.append(value, " تومان");
      } else amount.textContent = venue.external?"قیمت در سایت رزرو":"قیمت با تماس";
      const rating = document.createElement("small");
      rating.textContent = venue.reviews ? "★ " + number(venue.rating) : "بدون امتیاز (۰ نظر)";
      pin.append(name);
      if(!locationOnly)pin.append(amount);
      pin.append(rating);
      pin.addEventListener("click", () => {
        if (!fullScreen && shell.current?.matches(":modal")) closeExpanded();
        callbacks.current.onSelect(venue.id);
      });
      L.marker(venue.coordinate, {
        icon: L.divIcon({
          html: pin,
          className: "price-pin",
          iconSize: [178, 82],
          iconAnchor: [89, 82],
        }),
        keyboard: false,
      }).addTo(layer.current);
    }
  }, [pins, selected, locationOnly, fullScreen]);
  const boundsKey = pins.map(({venue}) => `${venue.id}:${venue.coordinate.join(",")}`).sort().join("|");
  const fittedBounds = useRef("");
  useEffect(() => {
    if (boundsKey === fittedBounds.current) return;
    if (pins.length && map.current && !userMarker.current)
      { fittedBounds.current = boundsKey; map.current.fitBounds(
        L.latLngBounds(pins.map((p) => p.venue.coordinate)),
        { padding: [90, 95], maxZoom: 14 },
      ); }
  }, [boundsKey, pins]);
  return (
    <dialog
      open
      ref={shell}
      className={"venue-map" + (expanded ? " map-expanded" : "")}
      role={expanded ? "dialog" : "region"}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        closeExpanded();
      }}
    >
      <div
        ref={element}
        className="map-canvas"
        aria-label={label}
      />
      <button
        className="map-expand"
        onClick={expanded ? closeExpanded : expand}
      >
        <Icon name={expanded ? "minimize" : "maximize"} size={18} />
        {expanded ? "بستن نقشه" : compactView ? "استفاده از نقشه" : "تمام صفحه"}
      </button>
      <button className="map-locate" onClick={locate} disabled={locating}>
        <Icon name="location" size={17} />
        {locating ? "در حال دریافت…" : "موقعیت من"}
      </button>
      {failed && (
        <div className="map-fallback" role="status">
          نقشه بارگذاری نشد؛ {noun} ها در فهرست در دسترس اند.
        </div>
      )}
    </dialog>
  );
}
