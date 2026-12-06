"use client";
import Icon from "./icon";
export default function FilterChoices({
  options,
  values,
  onChange,
}: {
  options: { id: string; label: string }[];
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <div className="filter-chip-group">
      {options.map((item) => (
        <button
          type="button"
          key={item.id}
          className={
            values.includes(item.id) ? "quick-chip selected" : "quick-chip"
          }
          aria-pressed={values.includes(item.id)}
          onClick={() =>
            onChange(
              values.includes(item.id)
                ? values.filter((v) => v !== item.id)
                : [...values, item.id],
            )
          }
        >
          {item.label}
          {values.includes(item.id) && <Icon name="check" size={14} />}
        </button>
      ))}
    </div>
  );
}
export function BookingBenefits({
  discounted,
  installments,
  onDiscounted,
  onInstallments,
}: {
  discounted: boolean;
  installments: boolean;
  onDiscounted: (v: boolean) => void;
  onInstallments: (v: boolean) => void;
}) {
  return (
    <>
      <label className="check-field">
        <input
          type="checkbox"
          checked={discounted}
          onChange={(e) => onDiscounted(e.target.checked)}
        />
        تخفیف دار
      </label>
      <label className="check-field">
        <input
          type="checkbox"
          checked={installments}
          onChange={(e) => onInstallments(e.target.checked)}
        />
        رزرو قسطی
      </label>
    </>
  );
}
