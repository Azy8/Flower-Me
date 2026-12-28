"use client";

import { useId, useRef } from "react";
import type { Deco, DecoType } from "@/lib/bouquet";

/**
 * Decoration stickers on top of a generated bouquet (bows, pearls, lace, butterflies …).
 * Drawn as SVG, so moving / resizing / recolouring them is instant — the bouquet is not rebuilt.
 * Positions are in stage units (900 × 1400), like the bouquet layers.
 *   editable — admin: drag to move, tap to select (selected one gets an outline)
 *   show     — card page: false keeps them hidden until the bouquet has assembled, then they pop in
 */
export function Decorations({
  items,
  editable = false,
  show = true,
  selected = null,
  onSelect,
  onMove,
}: {
  items: Deco[];
  editable?: boolean;
  show?: boolean;
  selected?: number | null;
  onSelect?: (i: number | null) => void;
  onMove?: (i: number, x: number, y: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; dx: number; dy: number; k: number } | null>(null);

  if (!show && !editable) return null;

  const down = (i: number) => (e: React.PointerEvent) => {
    if (!editable || !box.current) return;
    e.stopPropagation();
    e.preventDefault();
    const r = box.current.getBoundingClientRect();
    const k = 900 / r.width; // stage units per screen pixel
    drag.current = { i, k, dx: items[i].x - (e.clientX - r.left) * k, dy: items[i].y - (e.clientY - r.top) * k };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelect?.(i);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const x = Math.min(900, Math.max(0, (e.clientX - r.left) * d.k + d.dx));
    const y = Math.min(1400, Math.max(0, (e.clientY - r.top) * d.k + d.dy));
    onMove?.(d.i, Math.round(x), Math.round(y));
  };
  const up = () => (drag.current = null);

  return (
    <div ref={box} className={`absolute inset-0 ${editable ? "" : "pointer-events-none"}`} onPointerDown={editable ? () => onSelect?.(null) : undefined}>
      {items.map((d, i) => (
        <div
          key={i}
          onPointerDown={down(i)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={(e) => e.stopPropagation()}
          style={{
            left: `${d.x / 9}%`,
            top: `${d.y / 14}%`,
            width: `${d.s / 9}%`,
            transform: `translate(-50%,-50%) rotate(${d.r}deg)${d.f ? " scaleX(-1)" : ""}`,
            animationDelay: editable ? undefined : `${i * 110}ms`,
          }}
          className={`absolute aspect-square ${editable ? "cursor-grab touch-none active:cursor-grabbing" : "animate-deco-in"} ${
            editable && selected === i ? "rounded-lg outline-2 outline-offset-2 outline-dashed outline-[var(--a)]" : ""
          }`}
        >
          <Sticker type={d.t} color={d.c} />
        </div>
      ))}
    </div>
  );
}

/** "#rrggbb" mixed towards white (k > 0) or black (k < 0). */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return `rgb(${ch.join(",")})`;
}

/** One decoration drawn in a 100 × 100 box. */
export function Sticker({ type, color }: { type: DecoType; color: string }) {
  const lt = shade(color, 0.45), dk = shade(color, -0.25);
  const gid = `pg${useId().replace(/[^a-zA-Z0-9]/g, "")}`; // unique gradient id per sticker
  const common = { viewBox: "0 0 100 100", className: "size-full overflow-visible drop-shadow-[0_2px_2px_rgba(80,30,60,0.28)]", "aria-hidden": true } as const;
  switch (type) {
    case "bow":
    case "bigbow": {
      const big = type === "bigbow";
      return (
        <svg {...common}>
          {/* tails */}
          <path d={big ? "M47 52 L30 96 L38 92 L44 98 L52 55Z" : "M48 52 L36 90 L42 87 L46 92 L51 54Z"} fill={dk} />
          <path d={big ? "M53 52 L70 96 L62 92 L56 98 L48 55Z" : "M52 52 L64 90 L58 87 L54 92 L49 54Z"} fill={color} />
          {/* loops */}
          <path d={big ? "M50 48 C30 20 2 22 4 46 C6 66 30 64 50 52Z" : "M50 48 C35 26 12 28 13 46 C14 62 34 60 50 52Z"} fill={color} />
          <path d={big ? "M50 48 C70 20 98 22 96 46 C94 66 70 64 50 52Z" : "M50 48 C65 26 88 28 87 46 C86 62 66 60 50 52Z"} fill={color} />
          <path d={big ? "M46 49 C30 34 14 36 14 46 C24 42 36 44 46 51Z" : "M46 49 C34 38 22 40 22 47 C30 44 38 46 46 51Z"} fill={lt} opacity=".7" />
          <path d={big ? "M54 49 C70 34 86 36 86 46 C76 42 64 44 54 51Z" : "M54 49 C66 38 78 40 78 47 C70 44 62 46 54 51Z"} fill={lt} opacity=".7" />
          <ellipse cx="50" cy="50" rx={big ? 8 : 6} ry={big ? 9 : 7} fill={dk} />
          <ellipse cx="48.5" cy="48" rx={big ? 3 : 2.2} ry={big ? 3.5 : 2.6} fill={lt} opacity=".8" />
        </svg>
      );
    }
    case "pearls": {
      // a hanging strand of beads along a curve
      const beads = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12, x = 6 + t * 88, y = 30 + Math.sin(t * Math.PI) * 40;
        return <circle key={i} cx={x} cy={y} r={i % 3 === 1 ? 4.2 : 3.4} fill={`url(#${gid})`} />;
      });
      return (
        <svg {...common}>
          <defs>
            <radialGradient id={gid} cx=".35" cy=".35" r=".7">
              <stop offset="0" stopColor="#fff" />
              <stop offset=".6" stopColor={shade(color, 0.7)} />
              <stop offset="1" stopColor={shade(color, 0.1)} />
            </radialGradient>
          </defs>
          <path d="M6 30 Q50 110 94 30" fill="none" stroke={shade(color, 0.5)} strokeWidth=".8" />
          {beads}
        </svg>
      );
    }
    case "pearl":
      return (
        <svg {...common}>
          <defs>
            <radialGradient id={gid} cx=".35" cy=".35" r=".7">
              <stop offset="0" stopColor="#fff" />
              <stop offset=".6" stopColor={shade(color, 0.7)} />
              <stop offset="1" stopColor={shade(color, 0.1)} />
            </radialGradient>
          </defs>
          <circle cx="38" cy="56" r="20" fill={`url(#${gid})`} />
          <circle cx="66" cy="44" r="16" fill={`url(#${gid})`} />
          <circle cx="60" cy="72" r="12" fill={`url(#${gid})`} />
        </svg>
      );
    case "heart":
      return (
        <svg {...common}>
          <path d="M50 88 C20 66 6 48 10 30 C14 14 36 10 50 28 C64 10 86 14 90 30 C94 48 80 66 50 88Z" fill={color} />
          <path d="M26 26 C32 20 40 22 44 28" fill="none" stroke={lt} strokeWidth="5" strokeLinecap="round" opacity=".8" />
        </svg>
      );
    case "butterfly":
      return (
        <svg {...common}>
          <path d="M49 48 C36 18 8 16 10 36 C12 50 30 54 49 52Z" fill={color} />
          <path d="M51 48 C64 18 92 16 90 36 C88 50 70 54 51 52Z" fill={color} />
          <path d="M49 54 C34 56 20 68 28 80 C36 88 46 74 49 58Z" fill={lt} />
          <path d="M51 54 C66 56 80 68 72 80 C64 88 54 74 51 58Z" fill={lt} />
          <ellipse cx="50" cy="54" rx="2.6" ry="15" fill={dk} />
          <path d="M49 40 Q44 28 38 26 M51 40 Q56 28 62 26" fill="none" stroke={dk} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "sparkle":
      return (
        <svg {...common}>
          <path d="M50 4 C54 38 62 46 96 50 C62 54 54 62 50 96 C46 62 38 54 4 50 C38 46 46 38 50 4Z" fill={color} />
          <circle cx="50" cy="50" r="7" fill={lt} />
        </svg>
      );
    case "lace": {
      // a lace strip: band with tiny holes and a scalloped lower edge (rotate / stretch it along the paper)
      const n = 8, r = 50 / n;
      return (
        <svg {...common}>
          <rect x="0" y="34" width="100" height="14" fill={color} opacity=".92" />
          {Array.from({ length: n }, (_, i) => (
            <circle key={i} cx={(i + 0.5) * 2 * r} cy="48" r={r} fill={color} opacity=".92" />
          ))}
          {Array.from({ length: n * 2 }, (_, i) => (
            <circle key={`h${i}`} cx={((i + 0.5) * 100) / (n * 2)} cy="40" r="1.3" fill={dk} opacity=".35" />
          ))}
          {Array.from({ length: n }, (_, i) => (
            <circle key={`s${i}`} cx={(i + 0.5) * 2 * r} cy="50" r="2" fill={dk} opacity=".3" />
          ))}
        </svg>
      );
    }
  }
}
