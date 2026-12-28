"use client";

import { useEffect, useRef, useState } from "react";
import type { BouquetDef } from "@/lib/bouquet";
import { BouquetScene } from "./BouquetScene";
import { Decorations } from "./Decorations";

const FUR = "#b9825a";
const FUR_DARK = "#9a6a47";
const FUR_LIGHT = "#f1d6bd";

/**
 * Card intro "bear": a little bear runs in carrying the (bigger) finished bouquet over its head, stops and offers it;
 * tapping "ຮັບ" hands it over (onAccept). A tap while it is still running makes it arrive at once.
 * The real bouquet is drawn behind an SVG bear whose arms reach up to its paper.
 */
export function BearDelivery({ src, def, onAccept }: { src: string | HTMLCanvasElement; def: BouquetDef; onAccept: () => void }) {
  // Reduced motion: no running, the bear is simply there.
  const [arrived, setArrived] = useState(() => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [giving, setGiving] = useState(false);
  const accept = useRef(onAccept);
  useEffect(() => {
    accept.current = onAccept;
  }, [onAccept]);

  // Hand-over: the bear steps back softly, then the big bouquet takes its place.
  useEffect(() => {
    if (!giving) return;
    const t = setTimeout(() => accept.current(), 450);
    return () => clearTimeout(t);
  }, [giving]);

  const running = !arrived;
  return (
    <div className="flex flex-col items-center gap-6" onClick={() => setArrived(true)}>
      <div
        className={running ? "animate-bear-run-in" : giving ? "animate-bear-give" : ""}
        onAnimationEnd={(e) => e.target === e.currentTarget && setArrived(true)}
      >
        <div className={running ? "animate-bear-bob" : "animate-bear-idle"}>
          <div role="img" aria-label="ໝີນ້ອຍແບກຊໍ່ດອກໄມ້ມາສົ່ງ" className="relative aspect-[200/360] w-[min(60vw,270px)]">
            {/* the real bouquet, carried up over the little bear's head */}
            <BouquetScene src={src} def={def} still className="pointer-events-none absolute left-1/2 top-[-19%] h-[86%] -translate-x-1/2 -rotate-6">
              {def.deco && <Decorations items={def.deco} />}
            </BouquetScene>

            {/* the bear in front: legs, body, arms raised to the bouquet, head */}
            <svg viewBox="0 0 200 360" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <ellipse cx="100" cy="356" rx="30" ry="3.5" fill="#6b4a63" opacity=".15" />
              <g className={running ? "animate-bear-leg" : ""}>
                <rect x="83" y="326" width="15" height="28" rx="7" fill={FUR_DARK} />
                <ellipse cx="90.5" cy="350" rx="6" ry="3.5" fill={FUR_LIGHT} />
              </g>
              <g className={running ? "animate-bear-leg animate-bear-leg-alt" : ""}>
                <rect x="102" y="326" width="15" height="28" rx="7" fill={FUR_DARK} />
                <ellipse cx="109.5" cy="350" rx="6" ry="3.5" fill={FUR_LIGHT} />
              </g>
              <ellipse cx="100" cy="310" rx="30" ry="28" fill={FUR} />
              <ellipse cx="100" cy="316" rx="17" ry="16" fill={FUR_LIGHT} opacity=".7" />
              <path d="M78 298 Q62 262 88 230" fill="none" stroke={FUR} strokeWidth="11" strokeLinecap="round" />
              <path d="M122 298 Q138 262 112 230" fill="none" stroke={FUR} strokeWidth="11" strokeLinecap="round" />
              <circle cx="89" cy="229" r="7" fill={FUR_DARK} />
              <circle cx="111" cy="229" r="7" fill={FUR_DARK} />
              <circle cx="80" cy="243" r="9" fill={FUR} />
              <circle cx="120" cy="243" r="9" fill={FUR} />
              <circle cx="80" cy="243" r="4.5" fill="#e7a9a0" />
              <circle cx="120" cy="243" r="4.5" fill="#e7a9a0" />
              <circle cx="100" cy="263" r="24" fill={FUR} />
              <ellipse cx="100" cy="272" rx="11" ry="8" fill={FUR_LIGHT} />
              <ellipse cx="100" cy="268" rx="4" ry="3" fill="#4a2f25" />
              <path d="M96.5 275 Q100 278.5 103.5 275" fill="none" stroke="#4a2f25" strokeWidth="1.6" strokeLinecap="round" />
              {arrived ? (
                <>
                  {/* happy closed eyes once it has arrived */}
                  <path d="M88 258 Q92 254 96 258" fill="none" stroke="#3a241c" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M104 258 Q108 254 112 258" fill="none" stroke="#3a241c" strokeWidth="2.4" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="92" cy="257" r="3" fill="#3a241c" />
                  <circle cx="108" cy="257" r="3" fill="#3a241c" />
                  <circle cx="93" cy="256" r="1" fill="#fff" />
                  <circle cx="109" cy="256" r="1" fill="#fff" />
                </>
              )}
              <ellipse cx="85" cy="268" rx="4.5" ry="3" fill="#f08fa0" opacity=".55" />
              <ellipse cx="115" cy="268" rx="4.5" ry="3" fill="#f08fa0" opacity=".55" />
            </svg>
          </div>
        </div>
      </div>

      <div className="h-12">
        {arrived && !giving && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGiving(true);
            }}
            className="animate-card-pop rounded-full bg-white/90 px-6 py-3 text-sm font-bold text-plum-700 shadow-lg ring-1 ring-plum-700/10"
          >
            💐 ກົດຮັບຊໍ່ດອກໄມ້
          </button>
        )}
      </div>
    </div>
  );
}
