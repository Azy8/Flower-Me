/**
 * Generated bouquet for greeting cards (adapted from the shop's own "tulip card" prototype).
 *
 *   photo ──guessRecipe()──▶ Recipe (flower types, colours, positions; editable in the admin)
 *         ──buildBouquet()─▶ public/florist.js (Web Worker) models a NEW 3D bouquet, one image layer
 *                            per flower / petal ring / leaf group …
 *         ──pack()─────────▶ one sprite sheet image + BouquetDef (where each layer goes, in what order)
 *         ──assemble()─────▶ the card page grows it: paper → leaves → each flower opens ring by ring → bow
 *
 * Coordinates of the finished bouquet are on a 900 × 1400 stage.
 * SECURITY: BouquetDef comes back from the database and is shown to visitors, so readDef() checks
 * every field (names, numbers, sizes) before use; nothing in it is ever treated as HTML.
 */

export const FLOWER_TYPES = ["rose", "peony", "hydrangea", "pompom", "daisy", "lily", "tulip"] as const;
export const FILLER_TYPES = ["eucalyptus", "greenery", "tiny", "lavender", "berries"] as const;
export type FlowerType = (typeof FLOWER_TYPES)[number];
export const SHAPES = ["mid", "tall", "round"] as const;
export type Shape = (typeof SHAPES)[number];
export type FillerType = (typeof FILLER_TYPES)[number];

export const FLOWER_LABEL: Record<FlowerType, string> = {
  rose: "ກຸຫຼາບ",
  peony: "ດອກບານໃຫຍ່",
  hydrangea: "ໄຮເດຣນເຈຍ",
  pompom: "ດອກກົມ",
  daisy: "ເດຊີ / ທານຕະວັນ",
  lily: "ລິລີ",
  tulip: "ທິວລິບ",
};
export const FILLER_LABEL: Record<FillerType, string> = {
  eucalyptus: "ໃບຢູຄາ",
  greenery: "ໃບໄມ້ຝອຍ",
  tiny: "ດອກນ້ອຍ (ຍິບໂຊ)",
  lavender: "ລາເວນເດີ",
  berries: "ໝາກໄມ້ນ້ອຍ",
};

export type RecipeFlower = { type: FlowerType; x: number; y: number; size: number; color: string; center: string };
export type RecipeFiller = { type: FillerType; x: number; y: number; color: string };
export type Recipe = {
  seed: number;
  /** wrapping shape: mid = usual, tall = rounded back paper standing above the flowers, round = round collar */
  shape: Shape;
  /** older recipes: 1 = round, anything else = mid (only read when shape is missing) */
  round?: number;
  /** small decoration bows around the bouquet (0–12) and their colour (alternating with white) */
  bows: number;
  bowColor: string;
  /** pearls scattered over the flowers */
  pearls: boolean;
  paper: string;
  paper2: string;
  ribbon: string;
  leaf: string;
  flowers: RecipeFlower[];
  fillers: RecipeFiller[];
};

/** Decoration stickers placed by hand on the bouquet (drawn as SVG, see components/card/Decorations). */
export const DECO_TYPES = ["bow", "bigbow", "pearls", "pearl", "lace", "heart", "butterfly", "sparkle"] as const;
export type DecoType = (typeof DECO_TYPES)[number];
/** t type, x/y centre on the stage, s width (stage units), r rotation (deg), c colour, f mirrored */
export type Deco = { t: DecoType; x: number; y: number; s: number; r: number; c: string; f?: boolean };
export const DECO_SIZE: Record<DecoType, number> = { bow: 150, bigbow: 300, pearls: 280, pearl: 80, lace: 420, heart: 100, butterfly: 130, sparkle: 80 };
export const DECO_LABEL: Record<DecoType, string> = { bow: "🎀 ໂບນ້ອຍ", bigbow: "🎀 ໂບໃຫຍ່", pearls: "📿 ສາຍໄຂ່ມຸກ", pearl: "⚪ ໄຂ່ມຸກ", lace: "〰️ ລູກໄມ້", heart: "💗 ຫົວໃຈ", butterfly: "🦋 ຜີເສື້ອ", sparkle: "✨ ປະກາຍ" };
export const DECO_COLOR: Record<DecoType, string> = { bow: "#e8a0b4", bigbow: "#d98aa3", pearls: "#fff6ee", pearl: "#fff6ee", lace: "#ffffff", heart: "#f2a7bd", butterfly: "#a9c8f0", sparkle: "#ffe7a8" };

export function tidyDeco(v: unknown): Deco[] {
  return list(v, 30).map(obj).filter((d) => DECO_TYPES.includes(d.t as DecoType)).map((d) => ({
    t: d.t as DecoType,
    x: Math.round(num(d.x, 0, 900, 450)),
    y: Math.round(num(d.y, 0, 1400, 700)),
    s: Math.round(num(d.s, 20, 700, 120)),
    r: Math.round(num(d.r, -180, 180, 0)),
    c: hex(d.c, "#ffffff"),
    ...(d.f === true ? { f: true } : {}),
  }));
}

/** [name, x, y, w, h, sheetX, sheetY] — a layer on the stage and where it sits in the sprite sheet */
export type Part = [string, number, number, number, number, number, number];
/** [id, centreX, centreY, near(0|1), radius] */
export type Head = [string, number, number, number, number];
/**
 * k     — sheet pixels per stage unit (the sheet is stored smaller than the stage to save space; 1 = same size)
 * alpha — 1 when the sheet is a JPEG with its transparency stored as a grey copy under the colours
 *         (browsers that can't make WebP, e.g. iPhone Safari: much smaller than PNG)
 */
export type BouquetDef = { v: 1; rec: Recipe; heads: Head[]; early: string[]; late: string[]; near: string; order: string[]; parts: Part[]; k?: number; alpha?: 1; deco?: Deco[]; intro?: "bear" };
/** How the card opens: the bouquet assembles itself, or a bear runs in carrying it (def.intro = "bear"). */
export type Intro = "build" | "bear";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const num = (v: unknown, a: number, b: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, a, b) : d;
};
const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const list = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : []);

/** Clean any recipe-like value: every field is clamped / defaulted, unknown types dropped. */
export function tidyRecipe(v: unknown): Recipe {
  const o = obj(v);
  return {
    seed: Math.floor(num(o.seed, 1, 99999, 1 + Math.floor(Math.random() * 9999))),
    shape: SHAPES.includes(o.shape as Shape) ? (o.shape as Shape) : num(o.round, 0, 1, 0) > 0.75 ? "round" : "mid",
    bows: Math.round(num(o.bows, 0, 12, 0)),
    bowColor: hex(o.bowColor, hex(o.ribbon, "#e88aa2")),
    pearls: o.pearls === true,
    paper: hex(o.paper, "#e6d2b8"),
    paper2: hex(o.paper2, "#d9a9b4"),
    ribbon: hex(o.ribbon, "#e88aa2"),
    leaf: hex(o.leaf, "#4c8a3f"),
    flowers: list(o.flowers, 14).map((x) => {
      const f = obj(x);
      const color = hex(f.color, "#f0a0b4");
      return {
        type: FLOWER_TYPES.includes(f.type as FlowerType) ? (f.type as FlowerType) : "rose",
        x: num(f.x, 0, 1, 0.5),
        y: num(f.y, 0, 0.62, 0.3),
        size: num(f.size, 0.08, 0.42, 0.15),
        color,
        center: hex(f.center, color),
      };
    }),
    fillers: list(o.fillers, 7)
      .map(obj)
      .filter((f) => FILLER_TYPES.includes(f.type as FillerType))
      .map((f) => ({ type: f.type as FillerType, x: num(f.x, 0, 1, 0.5), y: num(f.y, 0, 0.6, 0.2), color: hex(f.color, "#8fae5a") })),
  };
}

const NAME = /^[a-z0-9*-]{1,12}$/;
const names = (v: unknown): v is string[] => Array.isArray(v) && v.length < 200 && v.every((s) => typeof s === "string" && NAME.test(s));
const nums = (v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));

/** Validate a stored BouquetDef. null = unusable (the card then opens without the bouquet). */
export function readDef(v: unknown): BouquetDef | null {
  const o = obj(v);
  const heads = o.heads;
  const parts = o.parts;
  if (!names(o.order) || !names(o.early) || !names(o.late) || typeof o.near !== "string" || !NAME.test(o.near)) return null;
  if (!Array.isArray(heads) || !heads.length || heads.length > 20) return null;
  if (!heads.every((h) => Array.isArray(h) && h.length === 5 && NAME.test(String(h[0])) && nums(h.slice(1)))) return null;
  if (!Array.isArray(parts) || !parts.length || parts.length > 300) return null;
  const okPart = (p: unknown) =>
    Array.isArray(p) && p.length === 7 && typeof p[0] === "string" && NAME.test(p[0]) && nums(p.slice(1)) &&
    p[3] > 0 && p[4] > 0 && p[3] < 1200 && p[4] < 1700 && p[5] >= 0 && p[6] >= 0;
  if (!parts.every(okPart)) return null;
  const def: BouquetDef = { v: 1, rec: tidyRecipe(o.rec), heads: heads as Head[], early: o.early, late: o.late, near: o.near, order: o.order, parts: parts as Part[], k: num(o.k, 0.3, 1, 1) };
  if (o.alpha === 1) def.alpha = 1;
  const deco = tidyDeco(o.deco);
  if (deco.length) def.deco = deco;
  if (o.intro === "bear") def.intro = "bear";
  return def;
}

/* ---------------- photo → recipe (runs in the admin's browser, no AI / no network) ---------------- */

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Load a user-picked file into a canvas (max 1000 px). Decoding rejects non-images. */
export async function photoCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 20 * 1048576) throw new Error("BAD_FILE");
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const c = canvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/**
 * Read colours and flower positions from the photo's pixels: background = median of the border,
 * bouquet = everything else; flower heads = k-means clusters of colourful, non-green pixels in the
 * upper part; paper / ribbon colours from bands lower down. Flower TYPES can't be seen this way,
 * so a mix is proposed and the owner can change them before building.
 */
export function guessRecipe(c: HTMLCanvasElement): Recipe | null {
  const w = 90;
  const h = Math.max(1, Math.round((90 * c.height) / c.width));
  const t = canvas(w, h);
  const g = t.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(c, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  type C3 = [number, number, number];
  const at = (i: number): C3 => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
  const far = (a: C3, b: C3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const med = (a: C3[]): C3 => [0, 1, 2].map((k) => a.map((v) => v[k]).sort((p, q) => p - q)[a.length >> 1]) as C3;
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const bg = med(edge.map(at));

  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  const on: number[] = [];
  for (let i = 0; i < w * h; i++)
    if (far(at(i), bg) > 34) {
      const x = i % w, y = (i / w) | 0;
      on.push(i);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  if (on.length < 60) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const H = (a: number[]) => "#" + a.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
  const zone = (a: number, b: number, m: number) => {
    const v = on.filter((i) => {
      const y = (((i / w) | 0) - y0) / bh, x = ((i % w) - x0) / bw;
      return y > a && y < b && Math.abs(x - 0.5) < m;
    }).map(at);
    return v.length ? med(v) : [220, 190, 170];
  };
  const green = (c: C3) => c[1] > c[0] * 1.03 && c[1] > c[2] * 1.12;
  // [x, y, r, g, b]
  const pts = on
    .filter((i) => (((i / w) | 0) - y0) / bh < 0.56 && !green(at(i)) && Math.max(...at(i)) > 95)
    .map((i) => [i % w, (i / w) | 0, ...at(i)]);
  if (pts.length < 20) return null;
  const ds = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 * 3 + (a[1] - b[1]) ** 2 * 3 + ((a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2 + (a[4] - b[4]) ** 2) * 0.12;
  // farthest-point seeding, then 8 rounds of k-means
  let S = [pts[pts.length >> 1]];
  while (S.length < 14) {
    let best = pts[0], m = -1;
    for (const p of pts) {
      let q = 1e9;
      for (const s of S) q = Math.min(q, ds(p, s));
      if (q > m) { m = q; best = p; }
    }
    S.push(best);
  }
  let n: number[] = [];
  for (let k = 0; k < 8; k++) {
    const z = S.map(() => [0, 0, 0, 0, 0, 0]);
    for (const p of pts) {
      let b = 0, m = 1e12;
      S.forEach((s, i) => { const q = ds(p, s); if (q < m) { m = q; b = i; } });
      for (let c = 0; c < 5; c++) z[b][c] += p[c];
      z[b][5]++;
    }
    n = z.map((v) => v[5]);
    S = S.map((s, i) => (n[i] ? z[i].slice(0, 5).map((v) => v / n[i]) : s));
  }
  // Closer to the photo: the type is guessed from colour + size (no AI here, so it is only a guess;
  // the owner can change it), the leaf colour comes from the photo's greens, and small white
  // clusters become baby's-breath fillers instead of big flowers.
  const hueOf = ([r, g, b]: number[]) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return { h: 0, s: 0 };
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: d / mx };
  };
  const greens = on.map(at).filter(green);
  // Shape: a round bouquet's outline narrows towards the top (a dome) and is widest lower down;
  // a cone stays wide up to its pointed paper edges. Snapped to the 3 choices offered in the admin.
  const rowW: number[] = Array(bh).fill(0);
  {
    const lo = Array(bh).fill(w), hi = Array(bh).fill(-1);
    for (const i of on) { const r = ((i / w) | 0) - y0, x = i % w; lo[r] = Math.min(lo[r], x); hi[r] = Math.max(hi[r], x); }
    for (let r = 0; r < bh; r++) rowW[r] = hi[r] >= lo[r] ? hi[r] - lo[r] + 1 : 0;
  }
  const top = rowW.slice(0, Math.max(1, Math.round(bh * 0.6)));
  const wMax = Math.max(1, ...top), atMax = top.indexOf(wMax) / bh;
  const band = rowW.slice(Math.round(bh * 0.05), Math.max(Math.round(bh * 0.05) + 1, Math.round(bh * 0.15)));
  const wTop = band.reduce((a, b) => a + b, 0) / band.length / wMax;
  const roundness = clamp((0.8 - wTop) / 0.4, 0, 1) * 0.7 + clamp((atMax - 0.2) / 0.25, 0, 1) * 0.3;
  const shape: Shape = roundness > 0.5 ? "round" : "mid";
  // Small bows / pearls are placed by hand as decorations (admin), not guessed from the photo.
  const ribbon = zone(0.69, 0.8, 0.3) as C3;
  const bows = 0;
  const fillers: { type: FillerType; x: number; y: number; color: string }[] = [
    { type: "eucalyptus", x: 0.2, y: 0.1, color: "#7fa08a" },
    { type: "greenery", x: 0.3, y: 0.2, color: "#7fa03a" },
  ];
  const flowers = S.map((s, i) => {
    const rgb = s.slice(2);
    const size = clamp((1.5 * Math.sqrt(n[i])) / bw, 0.11, 0.28);
    const { h, s: sat } = hueOf(rgb);
    const white = sat < 0.16 && Math.min(...rgb) > 185;
    const type: FlowerType = h > 200 && h < 300 && sat > 0.15 ? "hydrangea" : size >= 0.21 ? "peony" : "rose";
    return { n: n[i], white, type, x: (s[0] - x0) / bw, y: (s[1] - y0) / bh, size, color: H(rgb), center: H(rgb.map((v) => v * 0.72)) };
  }).filter((f) => f.n > pts.length * 0.015);
  const main = flowers.filter((f) => !(f.white && f.size < 0.14));
  for (const f of flowers) if (f.white && f.size < 0.14 && fillers.length < 7) fillers.push({ type: "tiny", x: f.x, y: f.y, color: "#fdf8f2" });
  return tidyRecipe({
    paper: H(zone(0.6, 0.68, 0.14)),
    paper2: H(zone(0.45, 0.6, 0.5)),
    ribbon: H(ribbon),
    shape,
    bows,
    bowColor: H(ribbon),
    leaf: greens.length > 30 ? H(med(greens)) : "#4c8a3f",
    fillers,
    flowers: main.length ? main : flowers,
  });
}

/* ---------------- recipe → layers (Web Worker) → sprite sheet ---------------- */

type Layer = { name: string; x: number; y: number; w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> };
type Arranged = { layers: Layer[]; order: string[]; early: string[]; late: string[]; heads: Head[] };

/** Model the bouquet in a worker (keeps the page responsive). progress: 0..1 */
export function buildBouquet(rec: Recipe, progress: (p: number) => void, signal?: AbortSignal): Promise<{ sheet: HTMLCanvasElement; def: BouquetDef }> {
  return new Promise((ok, no) => {
    const w = new Worker("/florist.js?v=7") // bump when florist.js changes (bypasses the browser cache);
    const stop = () => { w.terminate(); no(new DOMException("aborted", "AbortError")); };
    signal?.addEventListener("abort", stop, { once: true });
    w.onmessage = ({ data: m }: MessageEvent<{ p?: number; o?: Arranged; err?: string }>) => {
      if (m.p) progress(m.p);
      if (m.o || m.err) { w.terminate(); signal?.removeEventListener("abort", stop); }
      if (m.o) {
        try { ok(pack(m.o, rec)); } catch (e) { no(e); }
      }
      if (m.err) no(new Error(m.err));
    };
    w.onerror = (e) => { e.preventDefault(); w.terminate(); no(new Error("WORKER")); };
    w.postMessage(rec);
  });
}

/** All layers side by side on one sheet (rows, tallest first) + their stage positions. */
/** Sheet pixels per stage unit: 0.75 keeps it sharp on phones at about half the file size of 1. */
const SHEET_SCALE = 0.75;
function pack(o: Arranged, rec: Recipe) {
  const K = 900 / 1080, W = 1600, k = SHEET_SCALE;
  const L = o.layers
    .map((l) => {
      const w = Math.max(1, Math.round(l.w * K)); // stage size
      return { ...l, W: w, H: l.h, SW: Math.max(1, Math.round(w * k)), SH: Math.max(1, Math.round(l.h * k)), X: 0, Y: 0 };
    })
    .sort((a, b) => b.SH - a.SH);
  let x = 0, y = 0, row = 0;
  for (const l of L) {
    if (x + l.SW > W) { x = 0; y += row + 2; row = 0; }
    l.X = x; l.Y = y; x += l.SW + 2; row = Math.max(row, l.SH);
  }
  const sheet = canvas(W, y + row);
  const g = sheet.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  for (const l of L) {
    const t = canvas(l.w, l.h);
    t.getContext("2d")!.putImageData(new ImageData(l.data, l.w, l.h), 0, 0);
    g.drawImage(t, l.X, l.Y, l.SW, l.SH);
    t.width = 0;
  }
  const def: BouquetDef = {
    v: 1,
    rec,
    heads: o.heads,
    early: o.early,
    late: o.late,
    near: "n0",
    order: o.order,
    parts: L.map((l) => [l.name, Math.round(l.x * K), l.y - 145, l.W, l.H, l.X, l.Y]),
    k,
  };
  return { sheet, def };
}

const encode = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));

/**
 * Sheet → the smallest file this browser can make, on every device:
 *   WebP with transparency where the browser can encode WebP (Chrome, Android, Edge, Firefox);
 *   otherwise (iPhone Safari) one JPEG: colours on top, transparency as grey below (alpha = true).
 */
export async function sheetBlob(sheet: HTMLCanvasElement): Promise<{ blob: Blob; ext: "webp" | "jpg"; alpha: boolean }> {
  const webp = await encode(sheet, "image/webp", 0.8);
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp", alpha: false };
  const { width: w, height: h } = sheet;
  const src = sheet.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out = new ImageData(w, h * 2);
  const d = out.data, low = w * h * 4;
  for (let i = 0; i < low; i += 4) {
    d[i] = src[i]; d[i + 1] = src[i + 1]; d[i + 2] = src[i + 2]; d[i + 3] = 255; // colour, opaque
    d[low + i] = d[low + i + 1] = d[low + i + 2] = src[i + 3]; d[low + i + 3] = 255; // transparency as grey
  }
  const c = canvas(w, h * 2);
  c.getContext("2d")!.putImageData(out, 0, 0);
  const jpg = await encode(c, "image/jpeg", 0.8);
  c.width = 0;
  if (!jpg) throw new Error("ENCODE");
  return { blob: jpg, ext: "jpg", alpha: true };
}

/** Load a saved sheet for assemble(); a JPEG sheet gets its transparency back from the grey half. */
export function loadSheet(url: string, def: BouquetDef): Promise<CanvasImageSource> {
  return new Promise((ok, no) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // the public bucket allows it; needed to read pixels of a JPEG sheet
    img.decoding = "async";
    img.onerror = () => no(new Error("LOAD"));
    img.onload = () => {
      if (!def.alpha) return ok(img);
      try {
        const w = img.naturalWidth, h = img.naturalHeight >> 1;
        const c = canvas(w, h * 2);
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        const all = g.getImageData(0, 0, w, h * 2), d = all.data, low = w * h * 4;
        const out = new ImageData(w, h);
        for (let i = 0; i < low; i += 4) {
          out.data[i] = d[i]; out.data[i + 1] = d[i + 1]; out.data[i + 2] = d[i + 2]; out.data[i + 3] = d[low + i];
        }
        c.height = h;
        g.putImageData(out, 0, 0);
        ok(c);
      } catch (e) {
        no(e);
      }
    };
    img.src = url;
  });
}

/**
 * Generated sheets waiting for the card to be saved, by key (form values stay plain data).
 * Lives only in this browser tab.
 */
export const pendingSheets = new Map<string, HTMLCanvasElement>();

/* ---------------- the animation (card page + admin preview) ---------------- */

type El = HTMLElement & { p?: { x: number; y: number; w: number; h: number } };

/**
 * Put every layer on the stage (back to front) and grow the bouquet:
 * wrapping unfolds → leaves → each flower rises on its stem and opens ring by ring → fillers → bow.
 * Returns the time (ms) until the last piece has landed, plus finish/cancel controls.
 */
export function assemble(stage: HTMLElement, img: CanvasImageSource, def: BouquetDef) {
  const by = Object.fromEntries(def.parts.map((p) => [p[0], p]));
  const m: Record<string, El> = {};
  const anims: Animation[] = [];
  stage.replaceChildren();
  const k = def.k ?? 1;
  const one = (n: string) => {
    const [, x, y, w, h, sx, sy] = by[n];
    const sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k)); // size in the sheet
    const cv = canvas(sw, sh);
    cv.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const c: El = cv;
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = `position:absolute;visibility:hidden;will-change:transform;left:${x / 9}%;top:${y / 14}%;width:${w / 9}%;height:${h / 14}%`;
    c.p = { x, y, w, h };
    return (m[n] = c);
  };
  for (const n of def.order) {
    if (n[0] === "*") {
      const id = n.slice(1);
      const d: El = document.createElement("div");
      d.style.cssText = "position:absolute;inset:0;visibility:hidden;will-change:transform";
      m[id] = d;
      for (const l of "abc") if (by[`${id}-${l}`]) d.append(one(`${id}-${l}`));
      stage.append(d);
    } else if (by[n]) stage.append(one(n));
  }

  const go = (e: El | undefined, frames: Keyframe[], delay: number, duration: number, easing: string) => {
    if (!e) return;
    e.style.visibility = "visible";
    anims.push(e.animate(frames, { delay, duration, easing, fill: "both" }));
  };
  const at = (e: El, x: number, y: number) => {
    const p = e.p ?? { x: 0, y: 0, w: 900, h: 1400 };
    e.style.transformOrigin = `${((x - p.x) / p.w) * 100}% ${((y - p.y) / p.h) * 100}%`;
  };
  const TX = 446, TY = 975, ez = "cubic-bezier(.3,.6,.35,1)", step = Math.min(480, 4000 / def.heads.length);
  for (const n of ["back", "lapel", "paper", "front"]) {
    const e = m[n];
    if (!e) continue;
    const b = n === "back" || n === "lapel";
    at(e, TX, b ? TY : 1260);
    go(e, [{ transform: "scale(.12,.04)", opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "scale(1.03,1.02)", offset: 0.8 }, { transform: "none", opacity: 1 }], b ? 350 : 0, 1700, "cubic-bezier(.3,.6,.3,1)");
  }
  const up = (e: El | undefined, i: number, d: number, dur: number, y = TY) => {
    if (!e) return;
    at(e, TX, y);
    go(e, [{ transform: `rotate(${i % 2 ? 7 : -7}deg) scale(.05)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `rotate(${i % 2 ? -1.5 : 1.5}deg) scale(1.02)`, offset: 0.75 }, { transform: "none", opacity: 1 }], d, dur, ez);
  };
  def.early.forEach((n, i) => up(m[n], i, 1150 + i * 140, 1500));
  // Each flower is already in full bloom: it drops in from above with its stem and is pushed
  // down into the bouquet (small overshoot, then it settles), one after another.
  const SH = stage.clientHeight || 600; // px: drops are measured on the real stage
  def.heads.forEach(([id, x, y], i) => {
    const t = 1900 + i * step;
    const side = i % 2 ? 1 : -1;
    const dy = (y / 1400 + 0.3) * SH; // starts above the top edge
    const dx = ((x - 450) / 900) * SH * 0.12;
    const frames: Keyframe[] = [
      { transform: `translate(${dx}px,${-dy}px) rotate(${side * 9}deg)`, opacity: 0, easing: "cubic-bezier(.45,0,.85,.55)" },
      { opacity: 1, offset: 0.18 },
      { transform: `translate(0,${SH * 0.014}px) rotate(${-side * 1.2}deg)`, opacity: 1, offset: 0.7, easing: "ease-out" },
      { transform: `translate(0,${-SH * 0.005}px) rotate(${side * 0.4}deg)`, offset: 0.86, easing: "ease-in-out" },
      { transform: "none", opacity: 1 },
    ];
    for (const e of [m[`${id}-s`], m[id]]) {
      if (!e) continue;
      at(e, TX, TY); // same pivot (the tie point) for stem and head, so they move as one piece
      e.querySelectorAll("canvas").forEach((c) => (c.style.visibility = "visible"));
      go(e, frames, t, 1050, "linear");
    }
  });
  const end = 1900 + def.heads.length * step;
  up(m[def.near], 0, end - 1700, 1300, 830);
  def.late.forEach((n, i) => up(m[n], i, end + 100 + i * 160, 1200, 830));
  if (m.bow) {
    at(m.bow, 440, TY);
    go(m.bow, [{ transform: "scale(0) rotate(-20deg)" }, { transform: "scale(1.1) rotate(3deg)", offset: 0.65 }, { transform: "none" }], end + 950, 1000, "ease-out");
  }

  return {
    duration: end + 2000,
    /** Jump to the end and lay the single finished picture on top (crisper than the stacked layers). */
    finish(fade: number) {
      anims.forEach((a) => a.finish());
      go(m.full, [{ opacity: 0 }, { opacity: 1 }], 0, Math.max(1, fade), "ease");
    },
    cancel() {
      anims.forEach((a) => a.cancel());
    },
  };
}
