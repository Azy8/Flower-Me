"use client";

import { useEffect, useRef } from "react";

/**
 * Opening animation of a greeting card: the shop's real bouquet photo "assembles itself".
 *   1. the wrapping (lower part of the photo) grows up from the ribbon point,
 *   2. each flower head blooms in, one after another (scaled + turned, like petals opening),
 *   3. the whole photo settles in to fill the gaps.
 * Flower heads are found in the photo itself (colourful, non-green areas in its upper part);
 * if the photo can't be read (old browser, no CORS), a natural dome of heads is used instead.
 * Everything runs on one <canvas>, so it stays smooth on phones. Tap to skip.
 */

type Head = { x: number; y: number; r: number }; // in photo pixels
type Plan = { heads: Head[]; bowY: number; cutY: number }; // wrapping = everything below cutY

const DURATION = 4600; // ms, whole animation
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** 0 → 1 with a small overshoot (a bloom "pops" open). */
const easeBack = (t: number) => {
  const c = 1.6;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

/** Find the flower heads: a small k-means over colourful pixels of the upper part of the bouquet. */
function analyse(img: HTMLImageElement): Plan {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const fallback: Plan = {
    cutY: H * 0.58,
    bowY: H * 0.8,
    heads: [
      [0.5, 0.28, 0.13], [0.33, 0.33, 0.12], [0.67, 0.33, 0.12], [0.42, 0.18, 0.11], [0.58, 0.18, 0.11],
      [0.24, 0.45, 0.11], [0.76, 0.45, 0.11], [0.4, 0.45, 0.12], [0.6, 0.45, 0.12],
    ].map(([x, y, r]) => ({ x: x * W, y: y * H, r: r * W })),
  };
  try {
    const w = 90;
    const h = Math.max(1, Math.round((w * H) / W));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return fallback;
    g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; // throws if the image is cross-origin without CORS
    const at = (i: number) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
    const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const median = (list: number[][]) => [0, 1, 2].map((k) => list.map((v) => v[k]).sort((p, q) => p - q)[list.length >> 1]);

    // Background = median colour of the border; the bouquet = pixels clearly different from it.
    const edge: number[][] = [];
    for (let x = 0; x < w; x++) edge.push(at(x), at((h - 1) * w + x));
    for (let y = 0; y < h; y++) edge.push(at(y * w), at(y * w + w - 1));
    const bg = median(edge);
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    const on: number[] = [];
    for (let i = 0; i < w * h; i++) {
      if (dist(at(i), bg) <= 34) continue;
      const x = i % w, y = (i / w) | 0;
      on.push(i);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (on.length < 60) return fallback;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

    // Candidate petals: upper 58 % of the bouquet, not green, not dark.
    const green = (p: number[]) => p[1] > p[0] * 1.03 && p[1] > p[2] * 1.12;
    const pts = on
      .filter((i) => ((i / w) | 0) - y0 < bh * 0.58 && !green(at(i)) && Math.max(...at(i)) > 95)
      .map((i) => [i % w, (i / w) | 0, ...at(i)]);
    if (pts.length < 20) return fallback;

    // k-means on position (weighted) + colour; farthest-point start for well spread seeds.
    const ds = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 * 3 + (a[1] - b[1]) ** 2 * 3 + ((a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2 + (a[4] - b[4]) ** 2) * 0.12;
    let seeds = [pts[pts.length >> 1]];
    while (seeds.length < 10) {
      let best = pts[0], far = -1;
      for (const p of pts) {
        let q = Infinity;
        for (const s of seeds) q = Math.min(q, ds(p, s));
        if (q > far) { far = q; best = p; }
      }
      seeds.push(best);
    }
    let counts: number[] = [];
    for (let k = 0; k < 8; k++) {
      const sum = seeds.map(() => [0, 0, 0, 0, 0, 0]);
      for (const p of pts) {
        let b = 0, m = Infinity;
        seeds.forEach((s, i) => { const q = ds(p, s); if (q < m) { m = q; b = i; } });
        for (let c2 = 0; c2 < 5; c2++) sum[b][c2] += p[c2];
        sum[b][5]++;
      }
      counts = sum.map((v) => v[5]);
      seeds = seeds.map((s, i) => (counts[i] ? sum[i].slice(0, 5).map((v) => v / counts[i]) : s));
    }
    const k = W / w; // small canvas → photo pixels
    const heads = seeds
      .map((s, i) => ({ x: s[0] * k, y: s[1] * k, r: clamp((1.6 * Math.sqrt(counts[i])) / bw, 0.1, 0.24) * bw * k, n: counts[i] }))
      .filter((hd) => hd.n > pts.length * 0.02)
      .map(({ x, y, r }) => ({ x, y, r }));
    if (heads.length < 3) return fallback;
    return { heads, cutY: (y0 + bh * 0.56) * k, bowY: (y0 + bh * 0.82) * k };
  } catch {
    return fallback;
  }
}

export function BouquetIntro({ src, onDone }: { src: string; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const finish = useRef(onDone);
  const skip = useRef<() => void>(() => {});
  useEffect(() => {
    finish.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    let ended = false;
    let unfit = () => {};
    const end = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf);
      finish.current();
    };
    skip.current = end;

    const img = new Image();
    img.crossOrigin = "anonymous"; // the public bucket sends CORS headers, so the pixels can be read
    img.decoding = "async";
    img.onerror = end; // no photo → straight to the card
    img.onload = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return end();
      const W = img.naturalWidth, H = img.naturalHeight;
      const plan = analyse(img);
      // Bloom order: bottom heads first, top ones last (the bouquet "grows" upwards), with a little shuffle.
      const heads = [...plan.heads].sort((a, b) => b.y - a.y + (a.x - b.x) * 0.15);
      const g = canvas.getContext("2d");
      if (!g) return end();

      // Canvas size = photo fitted into ~86 % of the screen height / 92 % of the width, sharp on retina.
      const fit = () => {
        const s = Math.min((innerWidth * 0.92) / W, (innerHeight * 0.86) / H);
        const dpr = Math.min(2, devicePixelRatio || 1);
        canvas.style.width = `${W * s}px`;
        canvas.style.height = `${H * s}px`;
        canvas.width = Math.round(W * s * dpr);
        canvas.height = Math.round(H * s * dpr);
        g.setTransform((canvas.width / W), 0, 0, canvas.height / H, 0, 0); // draw in photo pixels
      };
      fit();
      addEventListener("resize", fit);
      unfit = () => removeEventListener("resize", fit);

      const t0 = performance.now();
      const step = Math.min(330, 2400 / heads.length);
      const frame = (now: number) => {
        const t = now - t0;
        g.clearRect(0, 0, W, H);

        // 1. Wrapping: the part below cutY grows from the ribbon point (0 – 1200 ms).
        const pw = clamp(t / 1200, 0, 1);
        if (pw > 0) {
          const s = easeBack(pw);
          g.save();
          g.globalAlpha = clamp(pw * 2.5, 0, 1);
          g.translate(W / 2, plan.bowY);
          g.scale(0.3 + 0.7 * s, s);
          g.translate(-W / 2, -plan.bowY);
          g.beginPath();
          g.rect(0, plan.cutY - H * 0.04, W, H);
          g.clip();
          g.drawImage(img, 0, 0);
          g.restore();
        }

        // 2. Flower heads bloom one by one (from 700 ms).
        heads.forEach((hd, i) => {
          const p = clamp((t - 700 - i * step) / 900, 0, 1);
          if (p <= 0) return;
          const s = easeBack(p);
          g.save();
          g.globalAlpha = clamp(p * 2, 0, 1);
          g.translate(hd.x, hd.y);
          g.rotate(((i % 2 ? 1 : -1) * (1 - easeOut(p)) * Math.PI) / 4);
          g.scale(0.15 + 0.85 * s, 0.15 + 0.85 * s);
          g.translate(-hd.x, -hd.y);
          g.beginPath();
          g.arc(hd.x, hd.y, hd.r * 1.15, 0, Math.PI * 2);
          g.clip();
          g.drawImage(img, 0, 0);
          g.restore();
        });

        // 3. The full photo settles in over everything (fills leaves, gaps, ribbon).
        const pf = clamp((t - (900 + heads.length * step)) / 1100, 0, 1);
        if (pf > 0) {
          g.save();
          g.globalAlpha = easeOut(pf);
          g.drawImage(img, 0, 0);
          g.restore();
        }

        if (t < Math.max(DURATION, 2200 + heads.length * step)) raf = requestAnimationFrame(frame);
        else setTimeout(end, 350); // a short pause on the finished bouquet
      };
      raf = requestAnimationFrame(frame);
    };
    img.src = src;
    return () => {
      ended = true;
      cancelAnimationFrame(raf);
      unfit();
      img.onload = null;
    };
  }, [src]);

  return (
    <button
      type="button"
      onClick={() => skip.current()}
      aria-label="ຊໍ່ດອກໄມ້ກຳລັງປະກອບ · ແຕະເພື່ອຂ້າມ"
      className="no-fx absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-3 [-webkit-tap-highlight-color:transparent]"
    >
      <canvas ref={ref} className="drop-shadow-[0_18px_30px_rgba(120,40,90,0.25)]" />
      <span className="animate-fade-in text-xs text-plum-700/60">ແຕະເພື່ອຂ້າມ</span>
    </button>
  );
}
