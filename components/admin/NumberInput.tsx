"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode" | "type"> & {
  /** raw value without separators: "5000", or "1.5" when `decimal` */
  value: string;
  onChange: (raw: string) => void;
  /** allow up to 2 decimals (quantities like 1.5 kg); money stays whole kip */
  decimal?: boolean;
  /** max digits before the decimal point (default 10 = up to 9,999,999,999) */
  maxDigits?: number;
};

/** No leading zeros ("0050" → "50"), but a single "0" stays. */
const trimZeros = (int: string) => int.replace(/^0+(?=\d)/, "");

/** Keep only what a number may contain: digits (+ one "." with ≤ 2 decimals when allowed). */
export function cleanNumber(text: string, decimal = false, maxDigits = 10) {
  if (!decimal) return trimZeros(text.replace(/\D/g, "")).slice(0, maxDigits);
  const [int = "", ...rest] = text.replace(/[^\d.]/g, "").split(".");
  const dec = rest.join("").slice(0, 2);
  return trimZeros(int).slice(0, maxDigits) + (text.includes(".") ? `.${dec}` : "");
}

/** "5000" → "5,000"; "1234.5" → "1,234.5" (display only). */
export const groupNumber = (raw: string) => {
  const [int, dec] = raw.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return dec === undefined ? grouped : `${grouped}.${dec}`;
};

/**
 * Number field: accepts digits only (letters and symbols are dropped as you type) and shows
 * thousands separators (5,000) while the form keeps the plain value ("5000").
 * The caret stays where the user is typing even when a comma is added or removed.
 */
export function NumberInput({ value, onChange, decimal = false, maxDigits = 10, className, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  // How many digits / dots were left of the caret before re-formatting.
  const caret = useRef<number | null>(null);
  const shown = groupNumber(value);

  useLayoutEffect(() => {
    const el = ref.current;
    if (caret.current == null || !el || document.activeElement !== el) return;
    let seen = 0;
    let pos = 0;
    while (pos < shown.length && seen < caret.current) {
      if (shown[pos] !== ",") seen++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [shown]);

  return (
    <input
      {...rest}
      ref={ref}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      className={className}
      value={shown}
      onChange={(e) => {
        const typed = e.target.value;
        const before = typed.slice(0, e.target.selectionStart ?? typed.length);
        caret.current = cleanNumber(before, decimal, maxDigits).length;
        onChange(cleanNumber(typed, decimal, maxDigits));
      }}
    />
  );
}
