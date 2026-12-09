"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  regionOptions,
  suggestRegions,
  validCoordinate,
  type Region,
} from "../../lib/booking/location";
import Icon from "../discovery/icon";
const Map = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => (
    <div className="mx-location-map mx-location-loading">
      در حال آماده شدن نقشه...
    </div>
  ),
});
export type ClubLocation = {
  coordinate: [number, number] | null;
  district: string;
  regions: Region[];
};
export default function LocationPicker({
  value,
  onChange,
}: {
  value: ClubLocation;
  onChange: (v: ClubLocation) => void;
}) {
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const point = value.coordinate;
  useEffect(() => {
    if (!point) return;
    const controller = new AbortController();
    setBusy(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/location?lat=${point[0]}&lng=${point[1]}`, {
          signal: controller.signal,
        });
        const result = await r.json();
        if (!r.ok) throw Error(result.error);
        if (controller.signal.aborted) return;
        const current = latest.current;
        if (!current.value.district.trim())
          current.onChange({ ...current.value, district: result.address });
        if (result.warning) setError(result.warning);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [point?.[0], point?.[1], attempt]);
  return (
    <div className="mx-location-picker">
      <fieldset>
        <legend>موقعیت سالن</legend>
        <p className="mx-muted">
          روی محل سالن بزن؛ برای تنظیم دقیق تر، نشان را جابه جا کن.
        </p>
        <Map
          point={point}
          onPick={(p) => {
            if (
              value.coordinate &&
              value.coordinate.every((n, i) => Math.abs(n - p[i]) < 0.0000001)
            )
              return;
            if (!validCoordinate(p)) {
              setError("فعلا موقعیت را داخل تهران انتخاب کن.");
              return;
            }
            onChange({
              ...value,
              coordinate: p,
              regions: suggestRegions(p),
              district: "",
            });
          }}
        />
        {point ? (
          <p className="mx-location-selected">
            <Icon name="check" size={16} /> موقعیت انتخاب شد
          </p>
        ) : (
          <p className="mx-muted">هنوز موقعیتی انتخاب نکرده ای.</p>
        )}
      </fieldset>
      <label>
        نشانی کوتاه
        <input
          value={value.district}
          onChange={(e) => onChange({ ...value, district: e.target.value })}
          required
          maxLength={180}
        />
        <small>
          نشانی از روی نقطه انتخاب شده نوشته می شود و قابل ویرایش است.
        </small>
      </label>
      {busy && (
        <p role="status" className="mx-muted">
          در حال پیدا کردن نشانی...
        </p>
      )}
      {error && (
        <p className="mx-location-error" role="status">
          {error}{" "}
          {point && (
            <button
              type="button"
              className="mx-link-button"
              onClick={() => setAttempt((n) => n + 1)}
            >
              تلاش دوباره
            </button>
          )}
        </p>
      )}
      <fieldset>
        <legend>محدوده سالن</legend>
        <p className="mx-muted">از روی موقعیت نقشه مشخص می شود.</p>
        <div className="mx-auto-regions" aria-live="polite">
          {value.regions.length ? (
            regionOptions
              .filter((r) => value.regions.includes(r.id))
              .map((r) => (
                <span key={r.id}>
                  <Icon name="location" size={14} />
                  {r.label}
                </span>
              ))
          ) : (
            <span className="mx-muted">ابتدا موقعیت سالن را انتخاب کن.</span>
          )}
        </div>
      </fieldset>
    </div>
  );
}
