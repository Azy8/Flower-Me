"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/format";

type Props = {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  /** danger = red confirm button (suspend, reject, delete…) */
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * Confirmation modal in the app's own style (instead of the browser's confirm()).
 * Native <dialog>: focus trap, Esc to close and top-layer stacking come from the browser.
 * Mount it only while open; it opens itself.
 */
export function ConfirmDialog({ title, children, confirmLabel, tone = "primary", busy, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onClose={onClose}
      // Click on the dimmed backdrop (outside the card) = cancel.
      onClick={(e) => e.target === e.currentTarget && !busy && ref.current?.close()}
      onCancel={(e) => busy && e.preventDefault()} // Esc can't cancel while the request runs
      className="m-auto w-[min(400px,92vw)] rounded-[22px] border-0 bg-white p-0 text-[#2B2226] shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] open:animate-card-pop"
    >
      <div className="flex flex-col gap-2 p-5">
        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
        {children && <div className="text-sm leading-relaxed text-[#6E6268]">{children}</div>}
      </div>
      <div className="flex gap-2.5 border-t border-adm-line p-4">
        {/* Cancel first and autofocused: Enter on an accidental open does nothing destructive. */}
        <button type="button" autoFocus disabled={busy} onClick={() => ref.current?.close()} className="btn-outline min-h-12 flex-1 border-adm-line">
          ຍົກເລີກ
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={cx("btn min-h-12 flex-1 text-white", tone === "danger" ? "bg-[#C62828]" : "bg-adm")}
        >
          {busy ? "ກຳລັງດຳເນີນການ…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
