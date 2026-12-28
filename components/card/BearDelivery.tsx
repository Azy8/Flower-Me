"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { BouquetDef } from "@/lib/bouquet";
import { BouquetScene } from "./BouquetScene";
import { Decorations } from "./Decorations";

const FUR = "#b9825a";
const FUR_DARK = "#9a6a47";
const FUR_LIGHT = "#f1d6bd";
const INK = "#3a241c";
const LINE = "#7a4e33"; // soft outline: keeps the arms readable over the tummy and the paper
const OUT = { stroke: LINE, strokeWidth: 2.5 } as const;
// Arms: from the shoulders (behind the bouquet) down the sides, round elbow, hands meeting at the bow.
const ARM_L = "M66 112 C50 116 44 138 46 162 Q50 206 84 220";
const ARM_R = "M134 112 C150 116 156 138 154 162 Q150 206 116 220";

// run  = dashes in from the left, straight past the middle and off the other side
// walk = waddles back in from the right to the middle (looking back over at it)
// here = stops, smiles and offers the bouquet
type Stage = "run" | "walk" | "here";

/**
 * Card intro "bear": a chibi bear hugging the finished bouquet runs across and off, waddles back in,
 * and offers it; tapping "ຮັບ" hands it over (onAccept). A tap while it is moving makes it arrive.
 * Drawn as two SVG layers (bear behind, arms in front) with the real bouquet hugged between them.
 */
export function BearDelivery({ src, def, onAccept }: { src: string | HTMLCanvasElement; def: BouquetDef; onAccept: () => void }) {
  // Reduced motion: no running, the bear is simply there.
  const [stage, setStage] = useState<Stage>(() =>
    typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "here" : "run",
  );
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

  const here = stage === "here";
  const move = stage === "run" ? "animate-bear-run-in" : stage === "walk" ? "animate-bear-walk-back" : giving ? "animate-bear-give" : "";
  const body = stage === "run" ? "animate-bear-bob" : stage === "walk" ? "animate-bear-waddle" : "animate-bear-idle";
  const leg = stage === "run" ? "animate-bear-leg" : stage === "walk" ? "animate-bear-leg animate-bear-leg-slow" : "";
  // Pupils glance left (back at the middle it ran past) while walking back.
  const look = stage === "walk" ? -3 : 0;
  const clip = `bear${useId().replace(/[^a-zA-Z0-9]/g, "")}`; // unique per bear (the admin preview and the card can both be on screen)

  return (
    <div className="flex flex-col items-center gap-4" onClick={() => setStage("here")}>
      <div
        className={move}
        onAnimationEnd={(e) => {
          if (e.target !== e.currentTarget) return; // ignore the looping animations inside
          setStage((s) => (s === "run" ? "walk" : "here"));
        }}
      >
        <div className={body}>
          <div role="img" aria-label="ໝີນ້ອຍອຸ້ມຊໍ່ດອກໄມ້ມາສົ່ງ" className="relative aspect-[200/284] w-[min(62vw,280px)]">
            {/* chibi bear behind the bouquet: big round head, round tummy, legs showing below */}
            <svg viewBox="0 0 200 284" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <ellipse cx="100" cy="275" rx="46" ry="5" fill="#6b4a63" opacity=".15" />
              <g className={leg}>
                <rect x="64" y="214" width="28" height="46" rx="14" fill={FUR} {...OUT} />
                <ellipse cx="77" cy="262" rx="18" ry="11" fill={FUR_DARK} {...OUT} />
                <ellipse cx="77" cy="264" rx="9" ry="5.5" fill={FUR_LIGHT} />
              </g>
              <g className={`${leg} animate-bear-leg-alt`}>
                <rect x="108" y="214" width="28" height="46" rx="14" fill={FUR} {...OUT} />
                <ellipse cx="123" cy="262" rx="18" ry="11" fill={FUR_DARK} {...OUT} />
                <ellipse cx="123" cy="264" rx="9" ry="5.5" fill={FUR_LIGHT} />
              </g>
              <ellipse cx="100" cy="170" rx="57" ry="58" fill={FUR} {...OUT} />
              {[ARM_L, ARM_R].map((d) => <Arm key={d} d={d} />)}
              <circle cx="58" cy="34" r="17" fill={FUR} {...OUT} />
              <circle cx="142" cy="34" r="17" fill={FUR} {...OUT} />
              <circle cx="58" cy="34" r="9" fill="#e7a9a0" />
              <circle cx="142" cy="34" r="9" fill="#e7a9a0" />
              <ellipse cx="100" cy="72" rx="50" ry="46" fill={FUR} {...OUT} />
              <ellipse cx="100" cy="90" rx="18" ry="13" fill={FUR_LIGHT} />
              <ellipse cx="100" cy="84" rx="6.5" ry="4.5" fill="#4a2f25" />
              <path d="M93 94 Q100 100 107 94" fill="none" stroke="#4a2f25" strokeWidth="2.4" strokeLinecap="round" />
              {here ? (
                <>
                  {/* happy closed eyes once it has arrived */}
                  <path d="M74 70 Q81 63 88 70" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
                  <path d="M112 70 Q119 63 126 70" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx={81 + look} cy="69" r="6.5" fill={INK} />
                  <circle cx={119 + look} cy="69" r="6.5" fill={INK} />
                  <circle cx={83 + look} cy="66.5" r="2.2" fill="#fff" />
                  <circle cx={121 + look} cy="66.5" r="2.2" fill="#fff" />
                </>
              )}
              <ellipse cx="68" cy="86" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
              <ellipse cx="132" cy="86" rx="8" ry="5" fill="#f08fa0" opacity=".55" />
            </svg>

            {/* the real bouquet, hugged in front of the tummy */}
            {/* Positioned by this wrapper, not by BouquetScene's className: BouquetScene is itself
                "relative", and with both classes iOS Safari ignored the % top (bouquet over the face). */}
            <div className="pointer-events-none absolute left-1/2 top-[15.8%] aspect-[900/1400] h-[74%] -translate-x-1/2">
              <BouquetScene src={src} def={def} still className="h-full">
                {def.deco && <Decorations items={def.deco} />}
              </BouquetScene>
            </div>

            {/* only the hands cross in front of the bouquet's neck; the rest of the arm stays behind the paper
                (clipped, so there is no seam where the two layers meet) */}
            <svg viewBox="0 0 200 284" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <defs>
                <clipPath id={clip}>
                  <rect x="66" y="180" width="68" height="80" />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clip})`}>
                {[ARM_L, ARM_R].map((d) => <Arm key={d} d={d} />)}
              </g>
              <ellipse cx="85" cy="220" rx="12.5" ry="11" fill={FUR_DARK} {...OUT} />
              <ellipse cx="115" cy="220" rx="12.5" ry="11" fill={FUR_DARK} {...OUT} />
            </svg>
          </div>
        </div>
      </div>

      <div className="h-12">
        {here && !giving && (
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

/** One outlined arm (dark stroke under a fur-coloured one). */
function Arm({ d }: { d: string }) {
  return (
    <>
      <path d={d} fill="none" stroke={LINE} strokeWidth="25" strokeLinecap="round" />
      <path d={d} fill="none" stroke={FUR} strokeWidth="20" strokeLinecap="round" />
    </>
  );
}
