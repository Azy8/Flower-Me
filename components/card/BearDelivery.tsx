"use client";

import { useEffect, useRef, useState } from "react";
import type { BouquetDef } from "@/lib/bouquet";
import { BouquetScene } from "./BouquetScene";
import { Decorations } from "./Decorations";

const FUR = "#b9825a";
const FUR_DARK = "#9a6a47";
const FUR_LIGHT = "#f1d6bd";

/**
 * Card intro "bear": a little bear runs in holding the finished bouquet, stops and offers it;
 * tapping "ຮັບ" hands it over (onAccept). A tap while it is still running makes it arrive at once.
 * Drawn as two SVG layers (body behind, arms in front) with the real bouquet held between them.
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
          <div role="img" aria-label="ໝີນ້ອຍຖືຊໍ່ດອກໄມ້ມາສົ່ງ" className="relative aspect-[200/260] w-[min(78vw,340px)]">
            {/* body, head and legs (behind the bouquet) */}
            <svg viewBox="0 0 200 260" className="absolute inset-0 size-full" aria-hidden>
              <ellipse cx="100" cy="255" rx="52" ry="5" fill="#6b4a63" opacity=".15" />
              <g className={running ? "animate-bear-leg" : ""}>
                <rect x="66" y="212" width="30" height="42" rx="14" fill={FUR_DARK} />
                <ellipse cx="81" cy="248" rx="12" ry="6" fill={FUR_LIGHT} />
              </g>
              <g className={running ? "animate-bear-leg animate-bear-leg-alt" : ""}>
                <rect x="104" y="212" width="30" height="42" rx="14" fill={FUR_DARK} />
                <ellipse cx="119" cy="248" rx="12" ry="6" fill={FUR_LIGHT} />
              </g>
              <ellipse cx="100" cy="165" rx="60" ry="62" fill={FUR} />
              <circle cx="60" cy="24" r="17" fill={FUR} />
              <circle cx="140" cy="24" r="17" fill={FUR} />
              <circle cx="60" cy="24" r="9" fill="#e7a9a0" />
              <circle cx="140" cy="24" r="9" fill="#e7a9a0" />
              <circle cx="100" cy="60" r="46" fill={FUR} />
              <ellipse cx="100" cy="78" rx="21" ry="15" fill={FUR_LIGHT} />
              <ellipse cx="100" cy="71" rx="7" ry="5" fill="#4a2f25" />
              <path d="M94 82 Q100 88 106 82" fill="none" stroke="#4a2f25" strokeWidth="2.5" strokeLinecap="round" />
              {arrived ? (
                <>
                  {/* happy closed eyes once it has arrived */}
                  <path d="M76 56 Q82 50 88 56" fill="none" stroke="#3a241c" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M112 56 Q118 50 124 56" fill="none" stroke="#3a241c" strokeWidth="3.5" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="82" cy="55" r="5" fill="#3a241c" />
                  <circle cx="118" cy="55" r="5" fill="#3a241c" />
                  <circle cx="83.5" cy="53.5" r="1.6" fill="#fff" />
                  <circle cx="119.5" cy="53.5" r="1.6" fill="#fff" />
                </>
              )}
              <ellipse cx="70" cy="70" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
              <ellipse cx="130" cy="70" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
            </svg>

            {/* the real bouquet, held in front of the body */}
            <BouquetScene src={src} def={def} still className="pointer-events-none absolute left-1/2 top-[30%] h-[58%] -translate-x-1/2">
              {def.deco && <Decorations items={def.deco} />}
            </BouquetScene>

            {/* arms + paws wrapped around the bouquet's neck */}
            <svg viewBox="0 0 200 260" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <path d="M50 148 Q58 186 86 182" fill="none" stroke={FUR} strokeWidth="20" strokeLinecap="round" />
              <path d="M150 148 Q142 186 114 182" fill="none" stroke={FUR} strokeWidth="20" strokeLinecap="round" />
              <circle cx="88" cy="181" r="11" fill={FUR_DARK} />
              <circle cx="112" cy="181" r="11" fill={FUR_DARK} />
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
