"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { assemble, type BouquetDef } from "@/lib/bouquet";

/**
 * A generated bouquet assembling itself (see lib/bouquet.ts). Used on the card page (intro, then it
 * stays behind the card) and in the admin preview.
 *   src   — the sprite sheet: a URL, or a canvas straight from the builder (admin preview)
 *   play  — change it to play again
 *   still — show the finished bouquet at once (no animation)
 *   onDone — called once the bouquet is complete (or skipped by a tap)
 *   children — drawn on top, positioned in % of the bouquet (e.g. the card tag hanging from the bow)
 */
export function BouquetScene({
  src,
  def,
  play = 0,
  still = false,
  onDone,
  className = "",
  children,
}: {
  src: string | HTMLCanvasElement;
  def: BouquetDef;
  play?: number;
  still?: boolean;
  onDone?: () => void;
  className?: string;
  children?: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const skip = useRef<() => void>(() => {});
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let alive = true;
    let run: ReturnType<typeof assemble> | null = null;
    const timers: number[] = [];
    let ended = false;
    const end = (quick: boolean) => {
      if (ended || !run) return;
      ended = true;
      timers.forEach(clearTimeout);
      run.finish(quick ? 1 : 700);
      timers.push(window.setTimeout(() => alive && done.current?.(), quick ? 250 : 1500));
    };
    skip.current = () => end(true);

    const start = (img: CanvasImageSource) => {
      if (!alive) return;
      run = assemble(el, img, def);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still || reduced) end(true);
      else timers.push(window.setTimeout(() => end(false), run.duration));
    };
    if (typeof src === "string") {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => start(img);
      img.onerror = () => alive && done.current?.(); // broken file: go straight to the card
      img.src = src;
    } else start(src);

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      run?.cancel();
      el.replaceChildren();
    };
  }, [src, def, play, still]);

  return (
    <div
      role={children ? "group" : "img"}
      aria-label="ຊໍ່ດອກໄມ້"
      onClick={() => skip.current()}
      className={`relative aspect-[900/1400] [-webkit-tap-highlight-color:transparent] ${className}`}
    >
      <div ref={stage} className="absolute inset-0" />
      {children}
    </div>
  );
}
