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
            "pointer-events-auto flex w-full max-w-md animate-toast-in items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ring-1",
            t.tone === "success" ? "bg-[#14633A] text-white ring-black/5" : "bg-[#B42318] text-white ring-black/5",
          )}
        >
          <Icon name={t.tone === "success" ? "check" : "close"} size={18} className="flex-none" />
          <span className="min-w-0 flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => (t.action?.onClick(), dismissToast(t.id))}
              className="flex-none cursor-pointer rounded-full bg-white px-3 py-1 text-xs font-bold text-[#14633A]"
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="ປິດ" onClick={() => dismissToast(t.id)} className="-mr-1.5 grid size-8 flex-none cursor-pointer place-items-center rounded-full text-white/80 hover:bg-white/15">
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
