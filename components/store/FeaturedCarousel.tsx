"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cx, kip } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { ProductImage } from "./ProductImage";
import { ProductLink } from "./ProductModal";

/** Time on each page before moving to the next. */
const INTERVAL_MS = 4000;
/** After the visitor swipes / drags / taps a dot, wait this long before auto-play resumes. */
const RESUME_MS = 6000;
/** A mouse drag shorter than this still counts as a click (opens the product). */
const DRAG_PX = 6;

/** Card width incl. gap = distance between two cards. */
function stepOf(el: HTMLElement) {
  const card = el.firstElementChild as HTMLElement | null;
  return card ? card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0") : 0;
}

/** Cards per screen (2 on phones, 3 on wider screens: set by the card width in CSS) and page count. */
function layoutOf(el: HTMLElement, count: number) {
  const step = stepOf(el);
  if (!step) return { perView: 1, pages: 1, page: 0 };
  const perView = Math.max(1, Math.round(el.clientWidth / step));
  const pages = Math.max(1, Math.ceil(count / perView));
  const max = el.scrollWidth - el.clientWidth;
  // At the very end the last (maybe partial) page is in view.
  const page = el.scrollLeft >= max - 4 ? pages - 1 : Math.round(el.scrollLeft / (step * perView));
  return { perView, pages, page };
}

/** Scroll to a page (a set of perView cards); the last page stops at the end of the row. */
function scrollToPage(el: HTMLElement, page: number, perView: number) {
  const max = el.scrollWidth - el.clientWidth;
  el.scrollTo({ left: Math.min(page * perView * stepOf(el), max), behavior: "smooth" });
}

/**
 * "ແນະນຳ" strip: products tagged RECOMMENDED, shown 2 (phone) or 3 (wider screen) at a time.
 * - Moves a whole set at a time: auto-play, tapping a dot, or swiping (snap points on each set).
 * - Touch swipes scroll natively; a mouse can drag the row too (desktop).
 * - Auto-play loops back to the first set; it pauses while the visitor interacts or the tab is
 *   hidden, and never runs with "reduce motion" or in theme previews.
 */
export function FeaturedCarousel({ items, arch, auto = true }: { items: Product[]; arch?: boolean; auto?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [view, setView] = useState({ perView: 2, pages: 1, page: 0 });

  const hold = () => {
    pausedUntil.current = Date.now() + RESUME_MS;
  };
  const measure = () => {
    if (track.current) setView(layoutOf(track.current, items.length));
  };

  // Re-measure when the screen size changes (2 ↔ 3 cards per set).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onResize = () => setView(layoutOf(el, items.length));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [items.length]);

  useEffect(() => {
    const el = track.current;
    if (!el || !auto || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.hidden || Date.now() < pausedUntil.current || drag.current) return;
      const v = layoutOf(el, items.length);
      if (v.pages > 1) scrollToPage(el, (v.page + 1) % v.pages, v.perView); // last set → back to the first
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [auto, items.length]);

  /* Mouse drag (touch and pen already scroll natively). Snap is switched off while dragging. */
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    hold();
    if (e.pointerType !== "mouse" || e.button !== 0 || !track.current) return;
    drag.current = { x: e.clientX, left: track.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = track.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_PX) return;
    if (!d.moved) {
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      el.style.scrollSnapType = "none";
      el.style.scrollBehavior = "auto";
    }
    el.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const d = drag.current;
    const el = track.current;
    if (!d || !el) return;
    if (d.moved) {
      el.style.scrollSnapType = "";
      el.style.scrollBehavior = "";
      // Settle on the nearest set, like a swipe.
      const v = layoutOf(el, items.length);
      scrollToPage(el, v.page, v.perView);
      // Keep the flag until the click that follows this mouseup has been swallowed.
      setTimeout(() => (drag.current = null), 0);
    } else drag.current = null;
  };

  if (!items.length) return null;

  return (
    <section aria-label="ສິນຄ້າແນະນຳ" className="mx-auto max-w-6xl pt-5 pb-6">
      <h2 className="px-4 font-head text-xl font-bold">ແນະນຳ</h2>

      <div
        ref={track}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={hold}
        onFocus={hold}
        onMouseEnter={hold}
        // A mouse drag must not also open the product under the pointer.
        onClickCapture={(e) => drag.current?.moved && (e.preventDefault(), e.stopPropagation())}
        onDragStart={(e) => e.preventDefault()}
        className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 select-none md:cursor-grab md:active:cursor-grabbing"
      >
        {items.map((p, i) => (
          <ProductLink
            key={p.id}
            product={p}
            // 2 per set on phones, 3 from ~576px wide; only the first card of each set is a snap point.
            className={cx(
              "group flex w-[calc((100%-0.75rem)/2)] flex-none flex-col @xl:w-[calc((100%-1.5rem)/3)]",
              i % view.perView === 0 && "snap-start",
            )}
          >
            <div className={cx("relative aspect-[4/5] overflow-hidden bg-art", arch ? "rounded-t-full rounded-b-2xl" : "rounded-[calc(var(--t-radius)+4px)]")}>
              <ProductImage product={p} alt={p.name} />
              <AvailabilityBadge value={p.availability} className="absolute bottom-2 left-2" />
            </div>
            <div className="mt-2 line-clamp-2 min-h-[2.7em] font-head text-[15px] leading-[1.35] font-bold transition-colors group-hover:text-accent-text">{p.name}</div>
            <div className="text-sm font-bold text-accent-text">{kip(p.price)}</div>
          </ProductLink>
        ))}
      </div>

      {/* Dots = one per set; tap one to jump there. */}
      {view.pages > 1 && (
        <div className="mt-2 flex justify-center gap-1">
          {Array.from({ length: view.pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`ຊຸດທີ ${i + 1} ຈາກ ${view.pages}`}
              aria-current={i === view.page || undefined}
              onClick={() => {
                hold();
                if (track.current) scrollToPage(track.current, i, view.perView);
              }}
              className="grid h-6 cursor-pointer place-items-center px-1"
            >
              <span className={cx("block h-2 rounded-full bg-accent transition-all", i === view.page ? "w-6" : "w-2 opacity-30 hover:opacity-60")} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
