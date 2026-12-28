"use client";

import { useEffect, useRef, useState } from "react";
import { BearDelivery } from "@/components/card/BearDelivery";
import { BouquetScene } from "@/components/card/BouquetScene";
import { Decorations, Sticker } from "@/components/card/Decorations";
import {
  buildBouquet,
  DECO_COLOR,
  DECO_LABEL,
  DECO_SIZE,
  DECO_TYPES,
  FILLER_LABEL,
  FILLER_TYPES,
  FLOWER_LABEL,
  FLOWER_TYPES,
  guessRecipe,
  pendingSheets,
  photoCanvas,
  tidyRecipe,
  type BouquetDef,
  type Deco,
  type FillerType,
  type FlowerType,
  type Intro,
  type Recipe,
  type Shape,
} from "@/lib/bouquet";
import type { FormBouquet } from "@/lib/types";

// sheet: a fresh canvas from the builder, or the URL of the bouquet already saved on the card
type Built = { sheet: HTMLCanvasElement | string; def: BouquetDef };
type Mode = "view" | "photo" | "building" | "preview";

const keep = (sheet: HTMLCanvasElement) => {
  const key = crypto.randomUUID();
  pendingSheets.clear(); // only the latest choice can be saved
  pendingSheets.set(key, sheet);
  return key;
};

/** Used when the photo can't be read: a dome of pink roses the owner can recolour. */
const DOME: [number, number, number][] = [[0.5, 0.2, 0.17], [0.3, 0.3, 0.15], [0.7, 0.3, 0.15], [0.42, 0.42, 0.15], [0.62, 0.45, 0.14], [0.22, 0.47, 0.13], [0.8, 0.47, 0.13]];
const domeRecipe = () =>
  tidyRecipe({
    flowers: DOME.map(([x, y, size], i) => ({ type: i % 3 === 1 ? "peony" : "rose", x, y, size, color: i % 2 ? "#f4b6c4" : "#e8708f" })),
    fillers: [{ type: "eucalyptus" }, { type: "greenery", x: 0.3, y: 0.2, color: "#7fa03a" }],
  });
const FILLER_SPOT: Record<FillerType, Partial<Recipe["fillers"][number]>> = {
  eucalyptus: { x: 0.2, y: 0.1, color: "#7fa08a" },
  greenery: { x: 0.72, y: 0.4, color: "#6f9f3a" },
  tiny: { x: 0.35, y: 0.25, color: "#fdf6f0" },
  lavender: { x: 0.5, y: 0.05, color: "#9c7cc8" },
  berries: { x: 0.65, y: 0.3, color: "#b8344e" },
};

/**
 * Card form block: make the bouquet that assembles itself when the card is opened.
 * Pick a photo → confirm → the browser builds a NEW bouquet inspired by it (types + colours,
 * not a copy) → watch the preview, tweak colours / flower types (the preview rebuilds itself shortly
 * after each change; flowers are numbered on it like in the list) → "ໃຊ້ຊໍ່ນີ້" uploads it.
 * The photo itself is never uploaded.
 */
export function BouquetMaker({ value, onChange }: { value: FormBouquet | null; onChange: (v: FormBouquet | null) => void }) {
  const [mode, setMode] = useState<Mode>("view");
  const [photo, setPhoto] = useState<string | null>(null); // preview of the picked photo (data URL)
  const [rec, setRec] = useState<Recipe | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [progress, setProgress] = useState(0);
  const [play, setPlay] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [still, setStill] = useState(false); // show the finished bouquet (after a live update) instead of replaying
  const [updating, setUpdating] = useState(false); // live rebuild running behind the current preview
  const [confirmRemove, setConfirmRemove] = useState(false); // "ເອົາຊໍ່ອອກ" asks first
  const [deco, setDeco] = useState<Deco[]>([]); // decoration stickers (moved freely, no rebuild needed)
  const [sel, setSel] = useState<number | null>(null); // selected sticker
  const [decor, setDecor] = useState(false); // decorating panel open
  const [bearShow, setBearShow] = useState(false); // full-screen preview of the bear intro
  const [focus, setFocus] = useState<number | null>(null); // flower row being edited → highlighted on the preview
  const file = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => { abort.current?.abort(); clearTimeout(timer.current); }, []);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    setNote("");
    try {
      const c = await photoCanvas(f);
      const guess = guessRecipe(c);
      if (!guess?.flowers.length) setNote("ອ່ານດອກໄມ້ໃນຮູບບໍ່ໄດ້ ຈະໃຊ້ຊໍ່ກຸຫຼາບແບບມາດຕະຖານ ແລ້ວປັບສີເອົາເອງໄດ້");
      setRec(guess?.flowers.length ? guess : domeRecipe());
      setPhoto(c.toDataURL("image/jpeg", 0.8));
      setBuilt(null);
      setEditing(false);
      setDeco([]);
      setSel(null);
      setMode("photo");
    } catch {
      setError("ເປີດຮູບນີ້ບໍ່ໄດ້ · ໃຊ້ໄດ້ສະເພາະ JPG, PNG, WEBP ບໍ່ເກີນ 20MB");
    }
  };

  /** quiet = live update while editing: keep showing the current preview, then swap in the finished result. */
  const build = async (r: Recipe, quiet = false) => {
    clearTimeout(timer.current);
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setError("");
    setProgress(0);
    if (quiet) setUpdating(true);
    else setMode("building");
    try {
      const b = await buildBouquet(r, setProgress, ctl.signal);
      setBuilt(b);
      setStill(quiet);
      setPlay((p) => p + 1);
      setMode("preview");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError("ສ້າງຊໍ່ບໍ່ສຳເລັດ ລອງໃໝ່ອີກຄັ້ງ (ເຄື່ອງອາດໜ່ວຍຄວາມຈຳບໍ່ພໍ)");
      if (!quiet) setMode(photo ? "photo" : "view");
    } finally {
      if (abort.current === ctl) setUpdating(false); // a newer build owns the flag otherwise
    }
  };

  /** Recipe edited on the preview screen: rebuild by itself once the owner pauses (0.9 s). */
  const edit = (r: Recipe) => {
    setRec(r);
    if (mode !== "preview" || !r.flowers.length) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => build(r, true), 900);
  };

  // Nothing is uploaded here: the sheet is uploaded once when the card is saved (no leftover files
  // from bouquets that were tried and then replaced).
  const use = () => {
    if (!built) return;
    // A new bouquet keeps the intro style chosen for the one it replaces.
    const def: BouquetDef = { ...built.def, deco: deco.length ? deco : undefined, intro: built.def.intro ?? value?.def.intro };
    onChange(typeof built.sheet === "string" ? { url: built.sheet, def } : { url: "", def, pending: keep(built.sheet) });
    setMode("view");
    setPhoto(null);
    setBuilt(null);
  };

  /** Saved bouquet → preview screen, with the colour editor or the decorations panel open. */
  const open = (decorate: boolean) => {
    if (!value) return;
    setRec(value.def.rec);
    setBuilt({ sheet: (value.pending && pendingSheets.get(value.pending)) || value.url, def: value.def });
    setDeco(value.def.deco ?? []);
    setSel(null);
    setStill(true);
    setEditing(!decorate);
    setDecor(decorate);
    setPhoto(null);
    setMode("preview");
  };

  const cancel = () => {
    clearTimeout(timer.current);
    abort.current?.abort();
    setUpdating(false);
    setMode("view");
    setPhoto(null);
    setBuilt(null);
    setError("");
    setNote("");
  };

  const reshuffle = () => {
    if (!rec) return;
    const r = { ...rec, seed: 1 + Math.floor(Math.random() * 99998) };
    setRec(r);
    build(r);
  };

  const input = (
    <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
  );
  const stageBg = "rounded-2xl bg-gradient-to-b from-[#f7e3f3] via-[#f1dcf3] to-[#e6d3f2]";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-adm-line bg-adm-soft/40 p-3">
      {input}
      <div className="flex items-baseline justify-between gap-2">
        <span className="label">ຊໍ່ດອກໄມ້ · ແອນິເມຊັນຕອນເປີດກາດ</span>
        <span className="hint">ບໍ່ບັງຄັບ</span>
      </div>

      {mode === "view" && (
        value ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <BouquetScene key={value.url || "pending"} src={(value.pending && pendingSheets.get(value.pending)) || value.url} def={value.def} play={play} still={play === 0} className={`mx-auto h-64 shrink-0 ${stageBg}`}>
              <Decorations items={value.def.deco ?? []} />
            </BouquetScene>
            <div className="flex flex-1 flex-col gap-2">
              {value.pending && <p className="hint font-semibold text-adm">ຍັງບໍ່ໄດ້ບັນທຶກ · ຊໍ່ຈະຖືກອັບໂຫຼດຕອນກົດບັນທຶກກາດ</p>}
              <div role="radiogroup" aria-label="ແບບຕອນເປີດກາດ" className="flex gap-2">
                {INTRO_CHOICES.map(([k, label]) => {
                  const on = (value.def.intro ?? "build") === k;
                  return (
                    <button key={k} type="button" role="radio" aria-checked={on}
                      onClick={() => onChange({ ...value, def: { ...value.def, intro: k === "bear" ? "bear" : undefined } })}
                      className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold ring-1 ${on ? "bg-adm text-white ring-adm" : "bg-white ring-adm-line"}`}>
                      {label}
                    </button>
                  );
                })}
              </div>
              <button type="button" onClick={() => (value.def.intro === "bear" ? setBearShow(true) : setPlay((p) => p + 1))} className="btn-outline rounded-xl">▶ ເບິ່ງແອນິເມຊັນ</button>
              <button type="button" onClick={() => open(false)} className="btn-outline rounded-xl">ປັບສີ / ຊະນິດດອກ</button>
              <button type="button" onClick={() => open(true)} className="btn-outline rounded-xl">✨ ຂອງຕົກແຕ່ງ</button>
              <button type="button" onClick={() => file.current?.click()} className="btn-outline rounded-xl">ສ້າງຈາກຮູບໃໝ່</button>
              {confirmRemove ? (
                <div role="alertdialog" aria-label="ຢືນຢັນເອົາຊໍ່ອອກ" className="rounded-[14px] border-2 border-[#B42318] bg-[#FEECEA] p-3">
                  <p className="text-sm font-bold text-[#8A1C12]">ເອົາຊໍ່ດອກໄມ້ອອກຈາກກາດນີ້? ກາດຈະເປີດແບບບໍ່ມີແອນິເມຊັນ</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setConfirmRemove(false)} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
                    <button type="button" onClick={() => { setConfirmRemove(false); onChange(null); }} className="btn flex-1 rounded-xl bg-[#B42318] text-white">ເອົາອອກ</button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmRemove(true)} className="btn rounded-xl border-2 border-[#F3B8B2] bg-white text-[#B42318]">ເອົາຊໍ່ອອກ</button>
              )}
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => file.current?.click()} className="btn-outline min-h-[64px] rounded-xl border-dashed">
            💐 ເລືອກຮູບຊໍ່ດອກໄມ້ ເພື່ອສ້າງແອນິເມຊັນ
          </button>
        )
      )}

      {bearShow && value && (
        <BearPreview src={(value.pending && pendingSheets.get(value.pending)) || value.url} def={value.def} onClose={() => setBearShow(false)} />
      )}

      {mode === "photo" && rec && (
        <div className="flex flex-col gap-3">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL preview, never uploaded
            <img src={photo} alt="ຮູບຕົ້ນແບບ" className="mx-auto max-h-64 rounded-xl object-contain" />
          )}
          {note && <p className="hint">{note}</p>}
          <p className="hint">ລະບົບຈະເບິ່ງສີ ແລະ ຕຳແໜ່ງດອກໃນຮູບ ແລ້ວສ້າງຊໍ່ໃໝ່ທີ່ປະກອບຂຶ້ນເທື່ອລະດອກ (ບໍ່ຄືຮູບ 100%) · ຮູບນີ້ບໍ່ຖືກອັບໂຫຼດ</p>
          {editing ? <RecipeEditor rec={rec} onChange={setRec} /> : (
            <button type="button" onClick={() => setEditing(true)} className="self-start text-sm font-semibold text-adm">ປັບສີ / ຊະນິດດອກກ່ອນສ້າງ ›</button>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={cancel} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
            <button type="button" onClick={() => build(rec)} disabled={!rec.flowers.length} className="btn-primary flex-[2] rounded-xl">ສ້າງຊໍ່ຈາກຮູບນີ້</button>
          </div>
        </div>
      )}

      {mode === "building" && (
        <div role="status" className="flex flex-col items-center gap-2 py-6">
          <p className="text-sm font-semibold">ກຳລັງຈັດຊໍ່ເທື່ອລະກີບ… {Math.round(progress * 100)}%</p>
          <progress max={1} value={progress} className="h-2 w-full max-w-xs accent-[var(--a)]" />
          <p className="hint">ອາດໃຊ້ເວລາ 10–40 ວິນາທີ ຂຶ້ນກັບເຄື່ອງ</p>
          <button type="button" onClick={cancel} className="btn-outline mt-1 rounded-xl px-5 text-sm">ຍົກເລີກ</button>
        </div>
      )}

      {mode === "preview" && built && rec && (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">ຕົວຢ່າງ · ລູກຄ້າຈະເຫັນແບບນີ້ຕອນເປີດກາດ</p>
          {/* While editing, the preview sticks to the top so changes can be seen next to the list. */}
          <div className={editing || decor ? "sticky top-16 z-10 -mx-1 rounded-2xl bg-adm-soft/90 p-1 backdrop-blur" : ""}>
            <BouquetScene src={built.sheet} def={built.def} play={play} still={still} className={`mx-auto ${editing || decor ? "h-[min(42vh,420px)]" : "h-[min(62vh,520px)]"} ${stageBg}`}>
              {editing && !decor && <FlowerNumbers def={built.def} focus={focus} />}
              <Decorations
                items={deco}
                editable={decor}
                selected={sel}
                onSelect={setSel}
                onMove={(i, x, y) => setDeco((d) => d.map((it, j) => (j === i ? { ...it, x, y } : it)))}
              />
              {updating && (
                <span role="status" className="absolute inset-x-0 bottom-2 mx-auto w-max rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-adm shadow">
                  ກຳລັງອັບເດດຕົວຢ່າງ… {Math.round(progress * 100)}%
                </span>
              )}
            </BouquetScene>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setStill(false); setPlay((p) => p + 1); }} className="btn-outline flex-1 rounded-xl">▶ ເບິ່ງອີກຄັ້ງ</button>
            <button type="button" onClick={reshuffle} className="btn-outline flex-1 rounded-xl">🔀 ຈັດໃໝ່</button>
            <button type="button" onClick={() => { setEditing((v) => !v); setDecor(false); }} className={`btn-outline flex-1 rounded-xl ${editing && !decor ? "bg-adm-soft" : ""}`}>ປັບສີ / ຊະນິດ</button>
            <button type="button" onClick={() => { setDecor((v) => !v); setEditing(false); }} className={`btn-outline flex-1 rounded-xl ${decor ? "bg-adm-soft" : ""}`}>✨ ຂອງຕົກແຕ່ງ</button>
          </div>
          {decor && <DecoPanel deco={deco} onChange={setDeco} sel={sel} onSelect={setSel} />}
          {editing && !decor && (
            <>
              <p className="hint">ແກ້ແລ້ວ ຕົວຢ່າງຈະອັບເດດເອງໃນບໍ່ເທົ່າໃດວິນາທີ · ເລກໃນລາຍການ = ເລກເທິງດອກໃນຮູບ</p>
              <RecipeEditor rec={rec} onChange={edit} focus={focus} onFocus={setFocus} />
            </>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={cancel} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
            <button type="button" onClick={use} className="btn-primary flex-[2] rounded-xl">✓ ໃຊ້ຊໍ່ນີ້</button>
          </div>
          <p className="hint">ກົດ “ໃຊ້ຊໍ່ນີ້” ແລ້ວ ຢ່າລືມກົດບັນທຶກກາດຢູ່ລຸ່ມສຸດ</p>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-semibold text-[#B42318]">{error}</p>}
    </div>
  );
}

const SHAPE_CHOICES: [Shape, string][] = [["mid", "ກາງ"], ["tall", "ເຈ້ຍຫຼັງສູງ"], ["round", "⚪ ກົມ"]];

/** Shape, paper / ribbon / leaf colours, each flower's colour + type, and which fillers to add. */
/**
 * Decorations: add stickers from the palette, drag them on the preview, then size / turn / recolour
 * the selected one here. No rebuild needed, changes show at once.
 */
const INTRO_CHOICES: [Intro, string][] = [["build", "🌸 ປະກອບຊໍ່ທີລະດອກ"], ["bear", "🧸 ໝີແບກຊໍ່ມາສົ່ງ"]];

/** The bear intro as visitors will see it (full screen, ✕ to close). */
function BearPreview({ src, def, onClose }: { src: string | HTMLCanvasElement; def: BouquetDef; onClose: () => void }) {
  const [got, setGot] = useState(false);
  const [run, setRun] = useState(0); // ↻ replays from the start
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="ຕົວຢ່າງ ໝີແບກຊໍ່ມາສົ່ງ" className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#f7e3f3] via-[#f1dcf3] to-[#e6d3f2]">
      <div className="absolute right-4 top-4 z-10 flex gap-2">
        <button type="button" onClick={() => { setGot(false); setRun((r) => r + 1); }} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow">↻ ເລີ່ມໃໝ່</button>
        <button type="button" onClick={onClose} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow">✕ ປິດ</button>
      </div>
      {got ? (
        <BouquetScene src={src} def={def} still className="animate-bouquet-receive h-[min(85dvh,140vw)]">
          {def.deco && <Decorations items={def.deco} />}
        </BouquetScene>
      ) : (
        <BearDelivery key={run} src={src} def={def} onAccept={() => setGot(true)} />
      )}
    </div>
  );
}

function DecoPanel({ deco, onChange, sel, onSelect }: { deco: Deco[]; onChange: (d: Deco[]) => void; sel: number | null; onSelect: (i: number | null) => void }) {
  const cur = sel != null ? deco[sel] : undefined;
  const patch = (p: Partial<Deco>) => sel != null && onChange(deco.map((d, i) => (i === sel ? { ...d, ...p } : d)));
  const add = (t: Deco["t"]) => {
    if (deco.length >= 30) return;
    const n = deco.length;
    onChange([...deco, { t, x: 450 + ((n * 47) % 160) - 80, y: 620 + ((n * 61) % 140) - 70, s: DECO_SIZE[t], r: 0, c: DECO_COLOR[t] }]);
    onSelect(n);
  };
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-white p-3 ring-1 ring-adm-line">
      <p className="hint">ກົດເພື່ອເພີ່ມ ແລ້ວລາກວາງເທິງຮູບຕົວຢ່າງ · ກົດທີ່ຂອງຕົກແຕ່ງເພື່ອເລືອກ ແລ້ວປັບຂະໜາດ / ໝຸນ / ສີ ຂ້າງລຸ່ມ</p>
      <div className="grid grid-cols-4 gap-1.5">
        {DECO_TYPES.map((t) => (
          <button key={t} type="button" onClick={() => add(t)} className="flex flex-col items-center gap-0.5 rounded-lg p-1.5 text-[10px] font-semibold text-adm-ink ring-1 ring-adm-line">
            <span className="size-8"><Sticker type={t} color={DECO_COLOR[t] === "#ffffff" || DECO_COLOR[t] === "#fff6ee" ? "#d9c7cf" : DECO_COLOR[t]} /></span>
            {DECO_LABEL[t].replace(/^\S+\s/, "")}
          </button>
        ))}
      </div>
      {cur ? (
        <div className="flex flex-col gap-2 rounded-lg bg-adm-soft/50 p-2.5">
          <span className="text-xs font-bold">ທີ່ເລືອກ: {DECO_LABEL[cur.t]}</span>
          <label className="flex items-center gap-2 text-xs">
            <span className="w-12 shrink-0">ຂະໜາດ</span>
            <input type="range" min={30} max={700} value={cur.s} onChange={(e) => patch({ s: Number(e.target.value) })} className="flex-1 accent-[var(--a)]" />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <span className="w-12 shrink-0">ໝຸນ</span>
            <input type="range" min={-180} max={180} value={cur.r} onChange={(e) => patch({ r: Number(e.target.value) })} className="flex-1 accent-[var(--a)]" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs">
              <input type="color" aria-label="ສີ" value={cur.c} onChange={(e) => patch({ c: e.target.value })} className="size-8 cursor-pointer rounded-lg border border-adm-line bg-white p-0.5" />
              ສີ
            </label>
            <button type="button" onClick={() => patch({ f: !cur.f })} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-adm-line">↔ ກັບດ້ານ</button>
            <button type="button" disabled={deco.length >= 30} onClick={() => { onChange([...deco, { ...cur, x: Math.min(900, cur.x + 40), y: Math.min(1400, cur.y + 40) }]); onSelect(deco.length); }} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-adm-line">⧉ ສຳເນົາ</button>
            <button type="button" onClick={() => { onChange(deco.filter((_, i) => i !== sel)); onSelect(null); }} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#B42318] ring-1 ring-[#F3B8B2]">✕ ລຶບ</button>
          </div>
        </div>
      ) : (
        deco.length > 0 && <p className="hint">ມີ {deco.length} ອັນ · ກົດທີ່ອັນໃດອັນໜຶ່ງໃນຮູບເພື່ອປັບ</p>
      )}
    </div>
  );
}

/**
 * Flower numbers on the preview (same numbers as the list), kept off the flowers themselves:
 * a small badge sits on each flower's upper-left edge; the flower being edited gets a ring around
 * it and the other badges fade out.
 */
const STAGE_PER_UNIT = 317; // ≈ stage units (900-wide stage) per bouquet-model unit at flower depth
function FlowerNumbers({ def, focus }: { def: BouquetDef; focus: number | null }) {
  return def.heads.map(([id, x, y, , r]) => {
    const i = Number(id.slice(1)); // florist ids: "f" + index in recipe.flowers
    const on = i === focus;
    const rad = r * STAGE_PER_UNIT; // flower radius on the stage
    const edge = rad * 0.75;
    return (
      <span key={id} aria-hidden="true" className="pointer-events-none">
        {on && (
          <span
            style={{ left: `${x / 9}%`, top: `${y / 14}%`, width: `${((rad * 2.1) / 900) * 100}%` }}
            className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_2px_var(--a)]"
          />
        )}
        <span
          style={{ left: `${(x - edge) / 9}%`, top: `${(y - edge) / 14}%` }}
          className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-bold shadow transition-all ${
            on ? "z-10 size-6 bg-adm text-xs text-white ring-2 ring-white" : focus == null ? "size-4 bg-white/85 text-[9px] text-adm" : "size-4 bg-white/60 text-[9px] text-adm opacity-0"
          }`}
        >
          {i + 1}
        </span>
      </span>
    );
  });
}

function RecipeEditor({ rec, onChange, focus, onFocus }: { rec: Recipe; onChange: (r: Recipe) => void; focus?: number | null; onFocus?: (i: number | null) => void }) {
  const set = (patch: Partial<Recipe>) => onChange({ ...rec, ...patch });
  const setFlower = (i: number, patch: Partial<Recipe["flowers"][number]>) =>
    set({ flowers: rec.flowers.map((f, j) => (j === i ? { ...f, ...patch, ...(patch.color ? { center: patch.color } : {}) } : f)) });
  const has = (t: FillerType) => rec.fillers.some((f) => f.type === t);
  const toggleFiller = (t: FillerType) =>
    set({ fillers: has(t) ? rec.fillers.filter((f) => f.type !== t) : tidyRecipe({ fillers: [...rec.fillers, { type: t, ...FILLER_SPOT[t] }] }).fillers });
  const addFlower = () => {
    const last = rec.flowers.at(-1);
    set({ flowers: [...rec.flowers, { type: last?.type ?? "rose", x: 0.25 + Math.random() * 0.5, y: 0.15 + Math.random() * 0.35, size: 0.14, color: last?.color ?? "#f0a0b4", center: last?.center ?? "#c04a70" }] });
  };
  const colour = (label: string, key: "paper" | "paper2" | "ribbon" | "leaf") => (
    <label className="flex items-center gap-2 text-sm">
      <input type="color" value={rec[key]} onChange={(e) => set({ [key]: e.target.value })} className="size-9 cursor-pointer rounded-lg border border-adm-line bg-white p-0.5" />
      {label}
    </label>
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-white p-3 ring-1 ring-adm-line">
      <div className="flex flex-col gap-1.5">
        <span className="label">ຊົງຊໍ່</span>
        <div className="flex gap-1.5">
          {SHAPE_CHOICES.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={rec.shape === v} onClick={() => set({ shape: v })} className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${rec.shape === v ? "bg-adm text-white ring-adm" : "bg-white text-adm-ink ring-adm-line"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {colour("ເຈ້ຍຫໍ່", "paper")}
        {colour("ເຈ້ຍຊັ້ນໃນ", "paper2")}
        {colour("ໂບ", "ribbon")}
        {colour("ໃບໄມ້", "leaf")}
      </div>

      <div className="flex flex-col gap-2">
        <span className="flex items-center justify-between gap-2">
          <span className="label">ດອກໄມ້ ({rec.flowers.length}/14)</span>
          <select
            aria-label="ຕັ້ງທຸກດອກເປັນຊະນິດດຽວກັນ"
            value=""
            onChange={(e) => e.target.value && set({ flowers: rec.flowers.map((f) => ({ ...f, type: e.target.value as FlowerType })) })}
            className="field min-h-0 w-auto py-1.5 text-xs"
          >
            <option value="">ຕັ້ງທຸກດອກເປັນ…</option>
            {FLOWER_TYPES.map((t) => <option key={t} value={t}>{FLOWER_LABEL[t]}</option>)}
          </select>
        </span>
        <ul className="flex flex-col gap-1.5" onPointerLeave={(e) => e.pointerType === "mouse" && onFocus?.(null)}>
          {rec.flowers.map((f, i) => (
            <li
              key={i}
              onPointerEnter={() => onFocus?.(i)}
              onFocusCapture={() => onFocus?.(i)}
              className={`flex items-center gap-2 rounded-lg p-0.5 transition-colors ${focus === i ? "bg-adm-soft" : ""}`}
            >
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${focus === i ? "bg-adm text-white" : "bg-adm-soft text-adm"}`}>{i + 1}</span>
              <input type="color" aria-label={`ສີດອກທີ ${i + 1}`} value={f.color} onChange={(e) => setFlower(i, { color: e.target.value })} className="size-9 shrink-0 cursor-pointer rounded-lg border border-adm-line bg-white p-0.5" />
              <select aria-label={`ຊະນິດດອກທີ ${i + 1}`} value={f.type} onChange={(e) => setFlower(i, { type: e.target.value as FlowerType })} className="field min-h-0 flex-1 py-2 text-sm">
                {FLOWER_TYPES.map((t) => <option key={t} value={t}>{FLOWER_LABEL[t]}</option>)}
              </select>
              <button type="button" aria-label={`ລຶບດອກທີ ${i + 1}`} disabled={rec.flowers.length <= 1} onClick={() => set({ flowers: rec.flowers.filter((_, j) => j !== i) })} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#B42318] disabled:opacity-30">✕</button>
            </li>
          ))}
        </ul>
        {rec.flowers.length < 14 && <button type="button" onClick={addFlower} className="self-start text-sm font-semibold text-adm">+ ເພີ່ມດອກ</button>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="label">ດອກແຊມ / ໃບປະດັບ</span>
        <div className="flex flex-wrap gap-1.5">
          {FILLER_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={has(t)} onClick={() => toggleFiller(t)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${has(t) ? "bg-adm text-white ring-adm" : "bg-white text-adm-ink ring-adm-line"}`}>
              {FILLER_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}
