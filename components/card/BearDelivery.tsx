"use client";

import { useEffect, useRef, useState } from "react";
import type { BouquetDef } from "@/lib/bouquet";
import { BouquetScene } from "./BouquetScene";
import { Decorations } from "./Decorations";

const FUR = "#b9825a";
const FUR_DARK = "#9a6a47";
const FUR_LIGHT = "#f1d6bd";

/**
 * Card intro "bear": a little bear runs in hugging the finished bouquet, stops and offers it;
 * tapping "ຮັບ" hands it over (onAccept). A tap while it is still running makes it arrive at once.
 * Drawn as two SVG layers (bear behind, arms in front) with the real bouquet hugged between them.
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
          <div role="img" aria-label="ໝີນ້ອຍອຸ້ມຊໍ່ດອກໄມ້ມາສົ່ງ" className="relative aspect-[200/300] w-[min(66vw,300px)]">
            {/* chibi bear behind the bouquet: big round head, round tummy, stubby feet */}
            <svg viewBox="0 0 200 300" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <ellipse cx="100" cy="286" rx="50" ry="5" fill="#6b4a63" opacity=".15" />
              <g className={running ? "animate-bear-leg" : ""}>
                <ellipse cx="76" cy="266" rx="19" ry="16" fill={FUR_DARK} />
                <ellipse cx="76" cy="271" rx="10" ry="7" fill={FUR_LIGHT} />
              </g>
              <g className={running ? "animate-bear-leg animate-bear-leg-alt" : ""}>
                <ellipse cx="124" cy="266" rx="19" ry="16" fill={FUR_DARK} />
                <ellipse cx="124" cy="271" rx="10" ry="7" fill={FUR_LIGHT} />
              </g>
              <ellipse cx="100" cy="196" rx="54" ry="58" fill={FUR} />
              <circle cx="58" cy="34" r="17" fill={FUR} />
              <circle cx="142" cy="34" r="17" fill={FUR} />
              <circle cx="58" cy="34" r="9" fill="#e7a9a0" />
              <circle cx="142" cy="34" r="9" fill="#e7a9a0" />
              <ellipse cx="100" cy="72" rx="50" ry="46" fill={FUR} />
              <ellipse cx="100" cy="90" rx="18" ry="13" fill={FUR_LIGHT} />
              <ellipse cx="100" cy="84" rx="6.5" ry="4.5" fill="#4a2f25" />
              <path d="M93 94 Q100 100 107 94" fill="none" stroke="#4a2f25" strokeWidth="2.4" strokeLinecap="round" />
              {arrived ? (
                <>
                  {/* happy closed eyes once it has arrived */}
                  <path d="M74 70 Q81 63 88 70" fill="none" stroke="#3a241c" strokeWidth="3.4" strokeLinecap="round" />
                  <path d="M112 70 Q119 63 126 70" fill="none" stroke="#3a241c" strokeWidth="3.4" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="81" cy="69" r="6.5" fill="#3a241c" />
                  <circle cx="119" cy="69" r="6.5" fill="#3a241c" />
                  <circle cx="83" cy="66.5" r="2.2" fill="#fff" />
                  <circle cx="121" cy="66.5" r="2.2" fill="#fff" />
                </>
              )}
              <ellipse cx="68" cy="86" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
              <ellipse cx="132" cy="86" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
            </svg>

            {/* the real bouquet, hugged in front of the tummy */}
            <BouquetScene src={src} def={def} still className="pointer-events-none absolute left-1/2 top-[15%] h-[78%] -translate-x-1/2">
              {def.deco && <Decorations items={def.deco} />}
            </BouquetScene>

            {/* arms + paws hugging the bouquet's neck */}
            <svg viewBox="0 0 200 300" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <path d="M48 186 Q54 242 86 246" fill="none" stroke={FUR} strokeWidth="18" strokeLinecap="round" />
              <path d="M152 186 Q146 242 114 246" fill="none" stroke={FUR} strokeWidth="18" strokeLinecap="round" />
              <ellipse cx="88" cy="246" rx="11" ry="10" fill={FUR_DARK} />
              <ellipse cx="112" cy="246" rx="11" ry="10" fill={FUR_DARK} />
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
