"use client";
import * as Slider from "@radix-ui/react-slider";
import type { ReactNode, InputHTMLAttributes } from "react";
import Icon from "../discovery/icon";
import { latinDigits, persianDigits } from "../../lib/shared/numbers";
export function Choice({
  selected,
  onClick,
  children,
  disabled = false,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"mx-choice " + (selected ? "selected" : "")}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {selected && <Icon name="check" size={16} />}
    </button>
  );
}
export function NumberInput({
  value,
  onValue,
  grouped = true,
  ...props
}: Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> & {
  value: string | number;
  onValue: (s: string) => void;
  grouped?: boolean;
}) {
  const raw = String(value),
    display =
      raw === ""
        ? ""
        : grouped
          ? persianDigits(Number(raw).toLocaleString("en-US"))
          : persianDigits(raw);
  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      value={display}
      onChange={(e) =>
        onValue(latinDigits(e.target.value).replace(/[^0-9]/g, ""))
      }
    />
  );
}
export function TimeInput({
  value,
  onValue,
  endOfDay = false,
  ...props
}: Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> & { value: string; onValue: (s: string) => void; endOfDay?: boolean }) {
  return (
    <input
      {...props}
      className={"mx-time-input " + (props.className || "")}
      type="time"
      step={60}
      lang="fa-IR"
      dir="ltr"
      value={value === "24:00" ? "00:00" : value}
      onChange={(event) => {
        const time = latinDigits(event.target.value);
        onValue(endOfDay && time === "00:00" ? "24:00" : time);
      }}
    />
  );
}

export function StatusSwitch({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: {
    id: string;
    label: string;
    tone: "info" | "danger" | "warning" | "success" | "neutral";
  }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const index = options.findIndex((o) => o.id === value),
    tone = options[index]?.tone ?? "neutral";
  return (
    <div
      className={"mx-segmented-status tone-" + tone}
      role="radiogroup"
      aria-label={label}
      style={
        {
          "--segments": options.length,
          "--selected": Math.max(0, index),
        } as import("react").CSSProperties
      }
    >
      {index >= 0 && (
        <span className="mx-segmented-indicator" aria-hidden="true" />
      )}
      {options.map((option, i) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === value}
          tabIndex={index === i || (index < 0 && i === 0) ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(option.id)}
          onKeyDown={(event) => {
            if (
              ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
            ) {
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? options.length - 1
                    : (i +
                        (event.key === "ArrowLeft" ? 1 : options.length - 1)) %
                      options.length;
              onChange(options[next].id);
              (
                event.currentTarget.parentElement?.querySelectorAll("button")[
                  next
                ] as HTMLButtonElement
              )?.focus();
            }
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function SingleSlider({value,min,max,step=1,label,onChange}:{value:number;min:number;max:number;step?:number;label:string;onChange:(value:number)=>void}){
 return <Slider.Root className="price-slider" dir="rtl" min={min} max={max} step={step} value={[value]} onValueChange={values=>onChange(values[0])}><Slider.Track className="price-track"><Slider.Range className="price-selected"/></Slider.Track><Slider.Thumb className="price-thumb" aria-label={label} aria-valuetext={persianDigits(String(value))+" درصد"}/></Slider.Root>;
}
