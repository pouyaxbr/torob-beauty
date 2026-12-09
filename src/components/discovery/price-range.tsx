"use client";
import * as Slider from "@radix-ui/react-slider";
import { price } from "../../lib/booking/catalog";
export default function PriceRange({
  bounds,
  value,
  onChange,
  format = price,
  step = 1000,
  labels = ["حداقل قیمت سانس", "حداکثر قیمت سانس"],
  minimumSteps = 0,
  stops,
  fromLabel = "از",
}: {
  bounds: [number, number];
  value: [number, number];
  onChange: (value: [number, number]) => void;
  format?: (value: number) => string;
  step?: number;
  labels?: [string, string];
  minimumSteps?: number;
  stops?: number[];
  fromLabel?: string;
}) {
  const disabled = bounds[0] === bounds[1];
  const sliderValue = stops
    ? value.map((v) => {
        const index = stops.findIndex((stop) => stop >= v);
        return index < 0 ? stops.length - 1 : index;
      })
    : value;
  return (
    <div className="dual-price-range">
      <div className="chosen-price" aria-live="polite">
        {fromLabel} <strong>{format(value[0])}</strong> تا{" "}
        <strong>{format(value[1])}</strong>
      </div>
      <Slider.Root
        className="price-slider"
        dir="rtl"
        min={stops ? 0 : bounds[0]}
        max={
          stops
            ? Math.max(1, stops.length - 1)
            : disabled
              ? bounds[1] + 1
              : bounds[1]
        }
        step={stops ? 1 : step}
        disabled={disabled}
        value={sliderValue}
        onValueChange={(v) =>
          onChange(
            (stops ? v.map((index) => stops[index]) : v) as [number, number],
          )
        }
        minStepsBetweenThumbs={minimumSteps}
      >
        <Slider.Track className="price-track">
          <Slider.Range className="price-selected" />
        </Slider.Track>
        <Slider.Thumb
          className="price-thumb"
          aria-label={labels[0]}
          aria-valuetext={format(value[0])}
        />
        <Slider.Thumb
          className="price-thumb"
          aria-label={labels[1]}
          aria-valuetext={format(value[1])}
        />
      </Slider.Root>
      <div className="price-bound-labels">
        <span>{format(bounds[0])}</span>
        <span>{format(bounds[1])}</span>
      </div>
    </div>
  );
}
