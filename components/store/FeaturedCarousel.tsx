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

/** Cards per set: 2 on phones, 3 from 576px wide (same breakpoint as Tailwind's @xl container size). */
const perViewFor = (width: number) => (width >= 576 ? 3 : 2);

/** Which set is in view: every set is exactly one track width wide. */
const pageOf = (el: HTMLElement) => (el.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : 0);

function scrollToPage(el: HTMLElement, page: number) {
  el.scrollTo({ left: page * el.clientWidth, behavior: "smooth" });
}

/**
 * "ແນະນຳ" strip: products tagged RECOMMENDED, split into SETS of 2 (phone) or 3 (wider screen).
 * Each set fills the whole width (nothing of the next set peeks in); 5 products at 2 per set =
 * 3 sets, the last one holding a single card.
 * - Moves a whole set at a time: auto-play, tapping a dot, or swiping (one snap point per set).
 * - Touch swipes scroll natively; a mouse can drag the row too (desktop).
 * - Auto-play loops back to the first set; it pauses while the visitor interacts or the tab is
 *   hidden, and never runs with "reduce motion" or in theme previews.
 */
export function FeaturedCarousel({ items, arch, auto = true }: { items: Product[]; arch?: boolean; auto?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [perView, setPerView] = useState(2);
  const [page, setPage] = useState(0);
  const sets = Array.from({ length: Math.ceil(items.length / perView) }, (_, i) => items.slice(i * perView, (i + 1) * perView));
  const pages = sets.length;

  const hold = () => {
    pausedUntil.current = Date.now() + RESUME_MS;
  };
  const measure = () => {
    if (track.current) setPage(pageOf(track.current));
  };

  // Cards per set follow the strip's width (2 ↔ 3); the view goes back to the first set when it changes.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const next = perViewFor(el.clientWidth);
      setPerView((prev) => {
        if (prev !== next) el.scrollTo({ left: 0 });
        return next;
      });
      setPage(pageOf(el));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || !auto || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.hidden || Date.now() < pausedUntil.current || drag.current) return;
      const total = Math.ceil(items.length / perViewFor(el.clientWidth));
      if (total > 1) scrollToPage(el, (pageOf(el) + 1) % total); // last set → back to the first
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
      scrollToPage(el, pageOf(el));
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
        className="no-scrollbar mt-3 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain select-none md:cursor-grab md:active:cursor-grabbing"
      >
        {sets.map((set, i) => (
          // One set = exactly the track width; empty cells keep the last set's cards the same size.
          <div
            key={i}
            role="group"
            aria-label={`ຊຸດທີ ${i + 1} ຈາກ ${pages}`}
            className="grid w-full flex-none snap-start snap-always gap-3 px-4 pb-2"
            style={{ gridTemplateColumns: `repeat(${perView}, minmax(0, 1fr))` }}
          >
            {set.map((p) => (
              <ProductLink key={p.id} product={p} className="group flex min-w-0 flex-col">
                <div className={cx("relative aspect-[4/5] overflow-hidden bg-art", arch ? "rounded-t-full rounded-b-2xl" : "rounded-[calc(var(--t-radius)+4px)]")}>
                  <ProductImage product={p} alt={p.name} />
                  <AvailabilityBadge value={p.availability} className="absolute bottom-2 left-2" />
                </div>
                <div className="mt-2 line-clamp-2 min-h-[2.7em] font-head text-[15px] leading-[1.35] font-bold transition-colors group-hover:text-accent-text">{p.name}</div>
                <div className="text-sm font-bold text-accent-text">{kip(p.price)}</div>
              </ProductLink>
            ))}
          </div>
        ))}
      </div>

      {/* Dots = one per set; tap one to jump there. */}
      {pages > 1 && (
        <div className="mt-2 flex justify-center gap-1">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`ໄປຊຸດທີ ${i + 1} ຈາກ ${pages}`}
              aria-current={i === page || undefined}
              onClick={() => {
                hold();
                if (track.current) scrollToPage(track.current, i);
              }}
              className="grid h-6 cursor-pointer place-items-center px-1"
            >
              <span className={cx("block h-2 rounded-full bg-accent transition-all", i === page ? "w-6" : "w-2 opacity-30 hover:opacity-60")} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
