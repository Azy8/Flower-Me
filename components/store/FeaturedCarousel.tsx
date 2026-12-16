"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { cx, kip } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { ProductImage } from "./ProductImage";
import { ProductLink } from "./ProductModal";

/** Time on each card before moving to the next. */
const INTERVAL_MS = 3500;
/** After the visitor swipes / taps, wait this long before auto-play resumes. */
const RESUME_MS = 6000;

/** Card width incl. gap = one scroll step. */
function stepOf(el: HTMLElement) {
  const card = el.firstElementChild as HTMLElement | null;
  return card ? card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0") : 0;
}

/** One card forward / back; past the end it loops to the first card (and the other way round). */
function advance(el: HTMLElement, dir: 1 | -1) {
  const max = el.scrollWidth - el.clientWidth;
  if (dir === 1 && el.scrollLeft >= max - 4) el.scrollTo({ left: 0, behavior: "smooth" });
  else if (dir === -1 && el.scrollLeft <= 4) el.scrollTo({ left: max, behavior: "smooth" });
  else el.scrollBy({ left: dir * stepOf(el), behavior: "smooth" });
}

function dots(el: HTMLElement) {
  const s = stepOf(el);
  if (!s) return { pages: 1, page: 0 };
  return { pages: Math.max(1, Math.round((el.scrollWidth - el.clientWidth) / s) + 1), page: Math.round(el.scrollLeft / s) };
}

/**
 * "ແນະນຳ" strip: products tagged RECOMMENDED in a swipeable, snapping row.
 * - Swipe / scroll by hand (native scroll-snap, works with touch, trackpad, keyboard).
 * - Auto-advances one card every few seconds and loops back to the start; pauses while the visitor
 *   interacts, while the tab is hidden, and never runs with "reduce motion" or in theme previews.
 */
export function FeaturedCarousel({ items, arch, auto = true }: { items: Product[]; arch?: boolean; auto?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const go = (dir: 1 | -1) => track.current && advance(track.current, dir);
  const hold = () => {
    pausedUntil.current = Date.now() + RESUME_MS;
  };
  // Dots: how many "stops" the row has, and which one is in view.
  const measure = () => {
    if (!track.current) return;
    const d = dots(track.current);
    setPages(d.pages);
    setPage(d.page);
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onResize = () => {
      const d = dots(el);
      setPages(d.pages);
      setPage(d.page);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [items.length]);

  useEffect(() => {
    const el = track.current;
    if (!el || !auto || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.hidden || Date.now() < pausedUntil.current) return;
      advance(el, 1);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [auto, items.length]);

  if (!items.length) return null;

  const arrow = "grid size-10 cursor-pointer place-items-center rounded-full border border-line bg-card text-ink shadow-sm transition-colors hover:bg-art";
  return (
    <section aria-label="ສິນຄ້າແນະນຳ" className="mx-auto max-w-6xl pt-5 pb-1">
      <div className="flex items-center justify-between gap-3 px-4">
        <h2 className="font-head text-xl font-bold">ແນະນຳ</h2>
        {items.length > 1 && (
          <div className="flex gap-2">
            <button type="button" aria-label="ກ່ອນໜ້າ" onClick={() => (hold(), go(-1))} className={arrow}>
              <Icon name="back" size={18} />
            </button>
            <button type="button" aria-label="ຖັດໄປ" onClick={() => (hold(), go(1))} className={arrow}>
              <Icon name="chevron" size={18} />
            </button>
          </div>
        )}
      </div>

      <div
        ref={track}
        onScroll={measure}
        onPointerDown={hold}
        onWheel={hold}
        onFocus={hold}
        onMouseEnter={hold}
        onMouseMove={hold}
        className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2"
      >
        {items.map((p) => (
          <ProductLink
            key={p.id}
            product={p}
            className="group flex w-[46%] flex-none snap-start flex-col @xl:w-[31%] @3xl:w-[23%] @5xl:w-[18.5%]"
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

      {pages > 1 && (
        <div className="flex justify-center gap-1.5 pt-1" aria-hidden="true">
          {Array.from({ length: pages }, (_, i) => (
            <span key={i} className={cx("h-1.5 rounded-full bg-accent transition-all", i === page ? "w-5" : "w-1.5 opacity-30")} />
          ))}
        </div>
      )}
    </section>
  );
}
