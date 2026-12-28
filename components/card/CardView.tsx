"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { fmtDate } from "@/lib/format";
import type { PublicCard } from "@/lib/types";
import { BearDelivery } from "./BearDelivery";
import { BouquetScene } from "./BouquetScene";
import { Decorations } from "./Decorations";
import FallingPetals from "./FallingPetals";
import PhotoLightbox from "./PhotoLightbox";
import { useSegmentAudio, type CardMusic } from "./use-segment-audio";

// With a bouquet: intro = it assembles itself (or, with def.intro "bear": bear = a bear runs in with it →
// tap "ຮັບ" → receive = the finished bouquet grows into place) → hang = finished bouquet with the card hanging from
// the bow (tap the card to open it; tap outside an opened envelope → closing → back to hang).
// front = closed envelope → back = flipped, letter peeking → opening (letter rises) → open (card modal)
type Phase = "intro" | "bear" | "receive" | "hang" | "closing" | "front" | "back" | "opening" | "open";

/** Greeting card opened from a QR (ported from the flower-card app). */
export function CardView({ card }: { card: PublicCard }) {
  const [phase, setPhase] = useState<Phase>(card.bouquet ? (card.bouquet.def.intro === "bear" ? "bear" : "intro") : "front");
  const [lightbox, setLightbox] = useState(false);
  const [closedFrom, setClosedFrom] = useState<"front" | "back">("front"); // envelope side while it shrinks away
  // Stable object: the audio hook re-creates the <audio> when this reference changes.
  const music = useMemo<CardMusic | null>(
    () => card.song && { src: card.song.url, title: card.song.title, start: card.song.start, end: card.song.end },
    [card.song],
  );
  const audio = useSegmentAudio(music);

  // Let the letter float out of the envelope before showing the card.
  useEffect(() => {
    if (phase !== "opening") return;
    const t = setTimeout(() => setPhase("open"), 750);
    return () => clearTimeout(t);
  }, [phase]);

  // Envelope shrinks away first, then the bouquet with the hanging card is back.
  useEffect(() => {
    if (phase !== "closing") return;
    const t = setTimeout(() => setPhase("hang"), 450);
    return () => clearTimeout(t);
  }, [phase]);
  // The handed-over bouquet grows for 1.2 s, then the card hangs from it.
  useEffect(() => {
    if (phase !== "receive") return;
    const t = setTimeout(() => setPhase("hang"), 1300);
    return () => clearTimeout(t);
  }, [phase]);
  const bear = card.bouquet?.def.intro === "bear";
  const atBouquet = phase === "intro" || phase === "bear" || phase === "receive" || phase === "hang";

  const tapEnvelope = () => {
    if (phase === "front") {
      setPhase("back");
      audio.play(); // must run inside the tap (mobile autoplay policy)
    } else if (phase === "back") setPhase("opening");
  };

  const chip = music && <MusicChip title={music.title} playing={audio.playing} onToggle={audio.toggle} />;

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#f7e3f3] via-[#f1dcf3] to-[#e6d3f2] px-4">
      <FallingPetals />

      {music && (phase === "back" || phase === "opening") && (
        <div className="animate-fade-in absolute inset-x-0 top-5 flex justify-center px-4">{chip}</div>
      )}

      {/* The bouquet grows first (tap to skip). Then the card hangs from the bow; while the card is
          open the bouquet stays behind it as a soft background. */}
      {card.bouquet && (
        <div
          className={`absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-[1600ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            atBouquet ? "" : "pointer-events-none scale-105 opacity-35"
          }`}
        >
          {phase === "bear" ? (
            <BearDelivery src={card.bouquet.url} def={card.bouquet.def} onAccept={() => setPhase("receive")} />
          ) : (
            <BouquetScene
              src={card.bouquet.url}
              def={card.bouquet.def}
              still={bear}
              onDone={() => setPhase((p) => (p === "intro" ? "hang" : p))}
              className={`h-[min(92dvh,150vw)] ${phase === "receive" ? "animate-bouquet-receive" : ""}`}
            >
              {card.bouquet.def.deco && <Decorations items={card.bouquet.def.deco} show={phase === "hang" || !atBouquet} />}
              {phase === "hang" && <HangingCard onOpen={() => setPhase("front")} />}
            </BouquetScene>
          )}
        </div>
      )}
      {card.bouquet && (phase === "intro" || phase === "hang") && (
        <p key={phase} className="animate-pulse-hint pointer-events-none absolute inset-x-0 bottom-10 text-center text-xs text-plum-700/70">
          {phase === "intro" ? "ແຕະເພື່ອຂ້າມ" : "ແຕະກາດທີ່ຫ້ອຍຢູ່ເພື່ອເປີດ 💌"}
        </p>
      )}

      {/* Opened envelope over the bouquet: tapping anywhere outside it puts it back on the bouquet. */}
      {card.bouquet && (phase === "front" || phase === "back") && (
        <button type="button" aria-label="ກັບໄປເບິ່ງຊໍ່ດອກໄມ້" onClick={() => {
            setClosedFrom(phase === "back" ? "back" : "front");
            setPhase("closing");
          }} className="no-fx absolute inset-0 cursor-default [-webkit-tap-highlight-color:transparent]" />
      )}
      {!atBouquet && (
        // From the bouquet the envelope rises in softly instead of popping up (and shrinks away when closed).
        <div className={`relative ${card.bouquet ? (phase === "closing" ? "animate-envelope-out" : "animate-envelope-in") : ""}`}>
          <Envelope title={card.title} phase={phase === "closing" ? closedFrom : phase} onTap={tapEnvelope} />
        </div>
      )}
      {card.bouquet && (phase === "front" || phase === "back") && (
        <p className="animate-fade-in pointer-events-none absolute inset-x-0 bottom-10 text-center text-[11px] text-plum-700/60">ແຕະບ່ອນວ່າງເພື່ອກັບໄປເບິ່ງຊໍ່ດອກໄມ້</p>
      )}

      <footer className="absolute inset-x-0 bottom-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-[11px] text-plum-700/60">
        {card.shop.name}{" "}
        {card.shop.phone && (
          <a href={`tel:${card.shop.phone}`} className="underline-offset-2 hover:underline">
            {card.shop.phone}
          </a>
        )}
      </footer>

      {phase === "open" && (
        <LetterCard card={card} musicSlot={chip} onClose={() => setPhase("back")} onOpenPhotos={() => setLightbox(true)} />
      )}
      {lightbox && <PhotoLightbox images={card.images} caption={card.caption ?? ""} onClose={() => setLightbox(false)} />}
    </main>
  );
}

/** Small envelope tied to the bouquet's bow with a string, swinging gently. Tap → the big envelope. */
function HangingCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-label="ແຕະເພື່ອເປີດກາດ"
      onClick={(e) => {
        e.stopPropagation(); // not a "skip" tap on the bouquet
        onOpen();
      }}
      // Hangs from just below the bow (bow knot ≈ 49% / 70% of the bouquet).
      className="no-fx animate-tag-in absolute top-[70%] left-[52%] w-[24%] cursor-pointer outline-none [-webkit-tap-highlight-color:transparent]"
    >
      <span className="animate-tag-swing block origin-top">
        {/* string */}
        <span className="mx-auto block h-[clamp(18px,6vw,40px)] w-px bg-plum-700/50" />
        <span className="relative block aspect-[4/3] overflow-hidden rounded-md bg-gradient-to-b from-[#f5bfe0] to-[#eaa2cf] shadow-[0_8px_18px_-6px_rgba(168,67,140,0.55)]">
          <span className="absolute inset-0 bg-[#eba8d3]" style={{ clipPath: "polygon(0 100%, 50% 50%, 100% 100%)" }} />
          <span className="absolute inset-0 bg-gradient-to-b from-[#f9d3ea] to-[#f3bde0]" style={{ clipPath: "polygon(0 0, 100% 0, 50% 58%)" }} />
          <span className="absolute top-[58%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-[clamp(10px,3.4vw,20px)]">💌</span>
        </span>
      </span>
    </button>
  );
}

/** Song title + play/pause + equalizer bars while playing. */
function MusicChip({ title, playing, onToggle }: { title: string; playing: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={playing ? "ຢຸດເພງ" : "ຫຼິ້ນເພງ"}
      className="flex max-w-full items-center gap-2 rounded-full bg-white/80 py-1.5 pr-3 pl-2 text-xs text-plum-700 shadow-sm ring-1 ring-blush-200 backdrop-blur"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-blush-400 text-[10px] text-white">{playing ? "❚❚" : "▶"}</span>
      <span className="truncate font-medium">🎵 {title || "ເພງປະກອບ"}</span>
      <span className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`w-[3px] rounded-full bg-blush-400 ${playing ? "animate-eq" : "h-1"}`}
            style={playing ? { animationDelay: `${i * 0.15}s` } : undefined}
          />
        ))}
      </span>
    </button>
  );
}

function Envelope({ title, phase, onTap }: { title: string; phase: Phase; onTap: () => void }) {
  const flipped = phase !== "front";
  const lifted = phase === "opening" || phase === "open";
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={flipped ? "ແຕະເພື່ອອ່ານຈົດໝາຍ" : "ແຕະເພື່ອເປີດຊອງຈົດໝາຍ"}
      // no-fx: no grey hover box / press shrink from the site-wide button styles; no mobile tap flash either.
      className={`no-fx relative flex cursor-pointer flex-col items-center outline-none [-webkit-tap-highlight-color:transparent] transition-opacity duration-500 ${phase === "open" ? "opacity-0" : "opacity-100"}`}
    >
      <div className={lifted ? "" : "animate-float-soft"}>
        {/* Top space reserved for the opened flap on the back side. */}
        <div className="relative mt-[120px] h-[200px] w-[min(82vw,320px)] [perspective:1200px]">
          <div
            className="relative h-full w-full transition-transform duration-[1100ms] ease-[cubic-bezier(0.45,0.05,0.25,1)] [transform-style:preserve-3d]"
            style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            <EnvelopeFront />
            <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <EnvelopeBack title={title} lifted={lifted} />
            </div>
          </div>
        </div>
      </div>
      <p className="animate-pulse-hint mt-6 text-sm font-medium text-plum-700">{flipped ? "ແຕະເພື່ອອ່ານຈົດໝາຍ 💌" : "ແຕະເພື່ອເປີດ"}</p>
    </button>
  );
}

/** Closed envelope: side/bottom folds, raised top flap, flower seal. */
function EnvelopeFront() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-xl bg-gradient-to-b from-[#f5bfe0] to-[#eaa2cf] shadow-[0_18px_40px_-12px_rgba(168,67,140,0.45)] [backface-visibility:hidden]">
      <div className="absolute inset-0 bg-[#f2b4da]" style={{ clipPath: "polygon(0 0, 50% 55%, 0 100%)" }} />
      <div className="absolute inset-0 bg-[#f2b4da]" style={{ clipPath: "polygon(100% 0, 50% 55%, 100% 100%)" }} />
      <div className="absolute inset-0 bg-[#eba8d3]" style={{ clipPath: "polygon(0 100%, 50% 50%, 100% 100%)" }} />
      <div className="absolute inset-0 drop-shadow-[0_3px_3px_rgba(168,67,140,0.25)]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#f9d3ea] to-[#f3bde0]" style={{ clipPath: "polygon(0 0, 100% 0, 50% 58%)" }} />
      </div>
      <span className="absolute top-[58%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl drop-shadow-sm">🌸</span>
    </div>
  );
}

/** Back of the envelope: flap open, letter with the title peeking out. */
function EnvelopeBack({ title, lifted }: { title: string; lifted: boolean }) {
  return (
    <>
      <div className="absolute bottom-full left-0 h-[120px] w-full bg-[#f6c2e2]" style={{ clipPath: "polygon(0 100%, 50% 0, 100% 100%)" }} />
      <div className="absolute inset-0 rounded-b-2xl bg-[#eda6d2] shadow-[0_18px_40px_-12px_rgba(168,67,140,0.45)]" />
      <div
        className={`absolute inset-x-[7%] top-[-30px] h-[170px] rounded-lg bg-white shadow-md transition-all duration-700 ease-out ${
          lifted ? "-translate-y-[180px] opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="flex items-start justify-center gap-2 px-3 pt-8">
          <span className="text-lg">🌷</span>
          <p className="line-clamp-2 text-center text-sm font-semibold text-plum-700">{title}</p>
          <span className="text-lg">🌷</span>
        </div>
      </div>
      <div className="absolute inset-0 rounded-b-2xl bg-[#f0aed6]" style={{ clipPath: "polygon(0 32%, 50% 64%, 100% 32%, 100% 100%, 0 100%)" }} />
      <span className="absolute top-[28%] -right-2 text-xl">🌸</span>
    </>
  );
}

function LetterCard({
  card,
  musicSlot,
  onClose,
  onOpenPhotos,
}: {
  card: PublicCard;
  musicSlot: ReactNode;
  onClose: () => void;
  onOpenPhotos: () => void;
}) {
  return (
    <div className="animate-fade-in fixed inset-0 z-20 flex items-center justify-center bg-[#8c5f92]/55 p-4 backdrop-blur-[2px]">
      <article role="dialog" aria-modal="true" aria-label={card.title} className="animate-card-pop relative flex max-h-[90dvh] w-full max-w-[380px] flex-col rounded-[28px] bg-gradient-to-b from-white to-[#fbf2fb] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="ປິດ"
          className="absolute top-4 right-4 flex size-8 cursor-pointer items-center justify-center rounded-full bg-blush-50 text-plum-700 hover:bg-blush-100"
        >
          ×
        </button>

        {musicSlot ? (
          <div className="flex justify-center pr-8">{musicSlot}</div>
        ) : (
          <div className="mx-auto flex h-8 w-14 items-center justify-center rounded-full bg-blush-200/80 text-base">💖</div>
        )}

        <h1 className="mt-4 text-center text-xl leading-snug font-semibold break-words text-plum-700">{card.title}</h1>
        <div className="mx-auto mt-3 flex w-40 items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-blush-200" />
          <span className="text-sm">🌸</span>
          <span className="h-px flex-1 bg-blush-200" />
        </div>
        <hr className="mt-4 border-blush-100" />

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto">
          <p className="text-[15px] leading-7 break-words whitespace-pre-wrap text-plum-800">{card.message}</p>
        </div>

        <footer className="mt-5 flex items-end justify-between gap-4 border-t border-blush-100 pt-4">
          <div className="space-y-1 pb-1">
            <p className="text-2xl">💖</p>
            <p className="text-xs tracking-wide text-plum-700/70">{fmtDate(card.date)}</p>
          </div>
          {card.images.length > 0 && (
            <Polaroid src={card.images[0]} caption={card.caption ?? ""} count={card.images.length} onClick={onOpenPhotos} />
          )}
        </footer>
      </article>
    </div>
  );
}

function Polaroid({ src, caption, count, onClick }: { src: string; caption: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count > 1 ? `ເບິ່ງຮູບທັງໝົດ ${count} ຮູບ` : "ເບິ່ງຮູບ"}
      className="relative mr-1 w-[130px] shrink-0 rotate-[5deg] cursor-pointer transition hover:rotate-[2deg] active:scale-95"
    >
      {count > 1 && <span className="absolute inset-0 -rotate-[9deg] rounded-sm bg-white shadow-md" />}
      <span className="relative block rounded-sm bg-white p-2 pb-7 shadow-lg ring-1 ring-black/5">
        <span className="relative block aspect-[4/5] overflow-hidden bg-blush-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </span>
        {caption && <span className="absolute inset-x-2 bottom-1.5 line-clamp-1 text-center text-[11px] text-gray-500">{caption}</span>}
      </span>
      {count > 1 && (
        <span className="absolute -top-2 -right-2 rounded-full bg-blush-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow">{count} ຮູບ</span>
      )}
    </button>
  );
}
