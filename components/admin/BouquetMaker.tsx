"use client";

import { useEffect, useRef, useState } from "react";
import { BouquetScene } from "@/components/card/BouquetScene";
import { errorMessage } from "@/lib/api";
import {
  buildBouquet,
  FILLER_LABEL,
  FILLER_TYPES,
  FLOWER_LABEL,
  FLOWER_TYPES,
  guessRecipe,
  photoCanvas,
  sheetBlob,
  tidyRecipe,
  type BouquetDef,
  type FillerType,
  type FlowerType,
  type Recipe,
} from "@/lib/bouquet";
import type { CardBouquet } from "@/lib/types";
import { uploadBouquet } from "@/lib/upload";

type Built = { sheet: HTMLCanvasElement; def: BouquetDef };
type Mode = "view" | "photo" | "building" | "preview";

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
 * not a copy) → watch the preview, tweak colours / flower types, rebuild → "ໃຊ້ຊໍ່ນີ້" uploads it.
 * The photo itself is never uploaded.
 */
export function BouquetMaker({ value, onChange }: { value: CardBouquet | null; onChange: (v: CardBouquet | null) => void }) {
  const [mode, setMode] = useState<Mode>("view");
  const [photo, setPhoto] = useState<string | null>(null); // preview of the picked photo (data URL)
  const [rec, setRec] = useState<Recipe | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [progress, setProgress] = useState(0);
  const [play, setPlay] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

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
      setMode("photo");
    } catch {
      setError("ເປີດຮູບນີ້ບໍ່ໄດ້ · ໃຊ້ໄດ້ສະເພາະ JPG, PNG, WEBP ບໍ່ເກີນ 20MB");
    }
  };

  const build = async (r: Recipe) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setError("");
    setProgress(0);
    setMode("building");
    try {
      const b = await buildBouquet(r, setProgress, ctl.signal);
      setBuilt(b);
      setPlay((p) => p + 1);
      setMode("preview");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError("ສ້າງຊໍ່ບໍ່ສຳເລັດ ລອງໃໝ່ອີກຄັ້ງ (ເຄື່ອງອາດໜ່ວຍຄວາມຈຳບໍ່ພໍ)");
      setMode(photo ? "photo" : "view");
    }
  };

  const use = async () => {
    if (!built) return;
    setSaving(true);
    setError("");
    try {
      const { blob, ext } = await sheetBlob(built.sheet);
      const url = await uploadBouquet(blob, ext);
      onChange({ url, def: built.def });
      setMode("view");
      setPhoto(null);
      setBuilt(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    abort.current?.abort();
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
            <BouquetScene key={value.url} src={value.url} def={value.def} play={play} still={play === 0} className={`mx-auto h-64 shrink-0 ${stageBg}`} />
            <div className="flex flex-1 flex-col gap-2">
              <button type="button" onClick={() => setPlay((p) => p + 1)} className="btn-outline rounded-xl">▶ ເບິ່ງແອນິເມຊັນ</button>
              <button type="button" onClick={() => { setRec(value.def.rec); setEditing(true); setBuilt(null); setPhoto(null); setMode("photo"); }} className="btn-outline rounded-xl">ປັບສີ / ຊະນິດດອກ</button>
              <button type="button" onClick={() => file.current?.click()} className="btn-outline rounded-xl">ສ້າງຈາກຮູບໃໝ່</button>
              <button type="button" onClick={() => onChange(null)} className="btn rounded-xl border-2 border-[#F3B8B2] bg-white text-[#B42318]">ເອົາຊໍ່ອອກ</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => file.current?.click()} className="btn-outline min-h-[64px] rounded-xl border-dashed">
            💐 ເລືອກຮູບຊໍ່ດອກໄມ້ ເພື່ອສ້າງແອນິເມຊັນ
          </button>
        )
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
          <BouquetScene src={built.sheet} def={built.def} play={play} className={`mx-auto h-[min(62vh,520px)] ${stageBg}`} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPlay((p) => p + 1)} className="btn-outline flex-1 rounded-xl">▶ ເບິ່ງອີກຄັ້ງ</button>
            <button type="button" onClick={reshuffle} className="btn-outline flex-1 rounded-xl">🔀 ຈັດໃໝ່</button>
            <button type="button" onClick={() => setEditing((v) => !v)} className="btn-outline flex-1 rounded-xl">ປັບສີ / ຊະນິດ</button>
          </div>
          {editing && (
            <>
              <RecipeEditor rec={rec} onChange={setRec} />
              <button type="button" onClick={() => build(rec)} disabled={!rec.flowers.length} className="btn-outline rounded-xl">ສ້າງໃໝ່ຕາມທີ່ປັບ</button>
            </>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={cancel} disabled={saving} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
            <button type="button" onClick={use} disabled={saving} className="btn-primary flex-[2] rounded-xl">{saving ? "ກຳລັງບັນທຶກ…" : "✓ ໃຊ້ຊໍ່ນີ້"}</button>
          </div>
          <p className="hint">ກົດ “ໃຊ້ຊໍ່ນີ້” ແລ້ວ ຢ່າລືມກົດບັນທຶກກາດຢູ່ລຸ່ມສຸດ</p>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-semibold text-[#B42318]">{error}</p>}
    </div>
  );
}

/** Paper / ribbon / leaf colours, each flower's colour + type, and which fillers to add. */
function RecipeEditor({ rec, onChange }: { rec: Recipe; onChange: (r: Recipe) => void }) {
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
        <ul className="flex flex-col gap-1.5">
          {rec.flowers.map((f, i) => (
            <li key={i} className="flex items-center gap-2">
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
