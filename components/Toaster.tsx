"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";
import { dismissToast, useToasts } from "@/lib/toast";

/**
 * Renders the toasts at the top centre of the screen; each one slides down.
 * The container is a manual popover, i.e. in the browser's top layer: opening
 * it while a modal <dialog> is open (cart, bill detail, confirm boxes) puts the toasts above it.
 */
export function Toaster() {
  const items = useToasts();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== "function") return; // old browser: plain fixed element
    try {
      const open = el.matches(":popover-open");
      // Opening (not re-opening) keeps toasts already shown from replaying their slide-in.
      if (items.length && !open) el.showPopover();
      else if (!items.length && open) el.hidePopover();
    } catch {
      // popover not supported in this state: the fixed position still shows it
    }
  }, [items]);

  return (
    <div
      ref={ref}
      popover="manual"
      className="pointer-events-none fixed inset-x-0 top-0 m-0 flex w-full [&:not(:popover-open)]:hidden max-w-none flex-col items-center gap-2 border-0 bg-transparent p-3 bottom-auto h-auto overflow-visible"
    >
      {/* Live region: screen readers announce new messages (errors assertively). */}
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={cx(
            "pointer-events-auto flex w-full max-w-md animate-toast-in items-center gap-2.5 rounded-2xl border bg-white/95 px-4 py-3 text-sm font-semibold shadow-[0_8px_24px_rgba(43,34,38,0.12)] backdrop-blur",
            // Soft look: white card, tinted border + coloured icon/text (no loud solid fill).
            t.tone === "success" ? "border-[#BFE3CD] text-[#14633A]" : "border-[#F5C2BD] text-[#B42318]",
          )}
        >
          <span className={cx("grid size-7 flex-none place-items-center rounded-full", t.tone === "success" ? "bg-[#E3F4EA]" : "bg-[#FEECEA]")}>
            <Icon name={t.tone === "success" ? "check" : "close"} size={16} />
          </span>
          <span className="min-w-0 flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => (t.action?.onClick(), dismissToast(t.id))}
              className="flex-none cursor-pointer rounded-full bg-[#E3F4EA] px-3 py-1 text-xs font-bold text-[#14633A] hover:bg-[#D2EDDC]"
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="ປິດ" onClick={() => dismissToast(t.id)} className="-mr-1.5 grid size-8 flex-none cursor-pointer place-items-center rounded-full text-[#8A7E84] hover:bg-[#F4EEF0]">
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
