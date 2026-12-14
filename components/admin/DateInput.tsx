"use client";

import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";

type Props = {
  /** YYYY-MM-DD, or "" for no date */
  value: string;
  /** Raw value from the native picker ("" when cleared): callers decide whether empty is allowed. */
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  id?: string;
  invalid?: boolean;
  placeholder?: string;
  /** smaller box (filters) */
  small?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** "2026-12-14" → "14/12/2026" (string split: no time-zone shift). */
export const dmy = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Date field that always SHOWS day/month/year (Lao convention), whatever the browser's language.
 * A native <input type="date"> can't be told its display format (it follows the browser locale,
 * e.g. month/day/year in English Chrome), so the real input sits invisibly on top of a styled box:
 * tapping still opens the device's own date picker, and the value stays YYYY-MM-DD.
 */
export function DateInput({ value, onChange, min, max, id, invalid, placeholder = "ວວ/ດດ/ປປປປ", small, className, "aria-label": ariaLabel }: Props) {
  return (
    <span className={cx("relative block", className)}>
      <input
        type="date"
        id={id}
        value={value}
        min={min}
        max={max}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        // Desktop Chrome opens the calendar only from its small icon; open it from anywhere on the box.
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // not allowed here (old browser / no user gesture): the native behaviour still works
          }
        }}
        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden="true"
        className={cx(
          "field flex items-center justify-between gap-2 peer-hover:border-adm/45 peer-focus-visible:border-adm peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-adm",
          small && "min-h-11",
          invalid && "border-[#B42318]",
        )}
      >
        <span className={cx("truncate tabular-nums", !value && "text-[#8A7E84]")}>{value ? dmy(value) : placeholder}</span>
        <Icon name="calendar" size={18} className="flex-none text-[#6E6268]" />
      </span>
    </span>
  );
}
