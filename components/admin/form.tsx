"use client";

import type { ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, errorMessage, FIELD_MESSAGES } from "@/lib/api";

/** Label + control + inline error + hint. `count` is the "12/150" counter on the right. */
export function Field({ label, error, hint, count, children }: { label: string; error?: string; hint?: ReactNode; count?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex justify-between gap-2">
        <span className="label">{label}</span>
        {count && <span className="hint">{count}</span>}
      </span>
      {children}
      {error && <span role="alert" className="text-xs font-semibold text-[#B42318]">{error}</span>}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Form-level error (network, permissions…) from a failed mutation. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return <p role="alert" className="text-sm text-[#B42318]">{errorMessage(error)}</p>;
}

/**
 * Copy the API's per-field validation errors (400 `fields`) onto the matching inputs,
 * so a server-only rule (e.g. "song belongs to another shop") shows next to its field.
 */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>) {
  if (!(e instanceof ApiError) || !e.fields) return;
  for (const [name, codes] of Object.entries(e.fields)) {
    if (codes?.length) setError(name as Path<T>, { message: FIELD_MESSAGES[codes[0]] ?? "ຂໍ້ມູນບໍ່ຖືກຕ້ອງ" });
  }
}

/** Shown when a page's query fails (after TanStack's automatic retries). */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-[#6E6268]">
      ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ
      <button type="button" onClick={onRetry} className="btn-outline min-h-11 rounded-xl text-sm">ລອງໃໝ່</button>
    </div>
  );
}
