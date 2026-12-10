import type { CSSProperties } from "react";

/**
 * Storefront themes. Each theme changes colors AND layout; the layout key picks
 * the hero / category nav / product list variant in components/store.
 * Keys must match the `Theme` enum in backend/prisma/schema.prisma.
 */
export type Layout = "grid" | "sections" | "editorial" | "playful" | "market" | "magazine" | "gallery";

type Theme = {
  name: string;
  code: string;
  layoutName: string;
  layout: Layout;
  bg: string; ink: string; muted: string;
  accent: string; onAccent: string; accentText: string;
  card: string; line: string; hero: string; onHero: string; art: string;
  radius: number;
  head: string; // CSS font variable from app/layout.tsx
  arch?: boolean; center?: boolean; wave?: boolean;
};

export const THEMES = {
  bloom: { name: "ບົວສະອາດ", code: "Bloom", layoutName: "ຕາຕະລາງຄລາສສິກ", layout: "grid", bg: "#FFF8F9", ink: "#2B2226", muted: "#74626A", accent: "#C2255C", onAccent: "#FFFFFF", accentText: "#C2255C", card: "#FFFFFF", line: "#F3D9E0", hero: "linear-gradient(135deg,#FCE4EC 0%,#F8BBD0 100%)", onHero: "#2B2226", art: "#FDEEF2", radius: 18, head: "--font-playfair" },
  forest: { name: "ຂຽວຄຣີມ", code: "Forest", layoutName: "ແຍກເປັນຫົວຂໍ້", layout: "sections", bg: "#F8F3EA", ink: "#1E4A2A", muted: "#56655A", accent: "#1E4A2A", onAccent: "#F8F3EA", accentText: "#1E4A2A", card: "#F8F3EA", line: "#DCD3C0", hero: "#1E4A2A", onHero: "#F8F3EA", art: "#EDE6D6", radius: 12, head: "--font-cormorant", center: true },
  noir: { name: "ດຳຫຼູຫຼາ", code: "Noir", layoutName: "ໜ້າປົກແບບນິຕະຍະສານ", layout: "editorial", bg: "#0B0B0C", ink: "#F4EFE6", muted: "#A8A39A", accent: "#8E24AA", onAccent: "#FFFFFF", accentText: "#D9A8EE", card: "#151517", line: "#2C2C31", hero: "#0B0B0C", onHero: "#F4EFE6", art: "#1D1D22", radius: 18, head: "--font-cormorant", arch: true },
  candy: { name: "ບົວຫວານ", code: "Candy", layoutName: "ມົນໆ ສົດໃສ", layout: "playful", bg: "#FFFFFF", ink: "#4A3B52", muted: "#756580", accent: "#C2576A", onAccent: "#FFFFFF", accentText: "#C2576A", card: "#FFFFFF", line: "#F1DDE6", hero: "#F8D7E0", onHero: "#5B3F6B", art: "#F7E9F0", radius: 28, head: "--font-fraunces", center: true, wave: true },
  emerald: { name: "ຂຽວມໍລະກົດ", code: "Emerald", layoutName: "ລາຍການແບບຕະຫຼາດ", layout: "market", bg: "#FFFFFF", ink: "#0F2E26", muted: "#56706A", accent: "#0B7A5A", onAccent: "#FFFFFF", accentText: "#0B7A5A", card: "#FFFFFF", line: "#DCEBE5", hero: "#0B7A5A", onHero: "#FFFFFF", art: "#EAF5F1", radius: 12, head: "--font-fraunces" },
  burgundy: { name: "ແດງເບີກັນດີ", code: "Burgundy", layoutName: "ນິຕະຍະສານ + ຂັ້ນຕອນສັ່ງ", layout: "magazine", bg: "#F8F1E7", ink: "#4A0F1E", muted: "#7D5A62", accent: "#6B1426", onAccent: "#FFF6EA", accentText: "#6B1426", card: "#F8F1E7", line: "#E4D6C3", hero: "linear-gradient(135deg,#8B1A33 0%,#5E1020 100%)", onHero: "#FFF3E6", art: "#EDE2D1", radius: 10, head: "--font-cormorant" },
  gallery: { name: "ຂາວມິນິມອນ", code: "Fleur", layoutName: "ແກລເລີຣີເລື່ອນຂ້າງ", layout: "gallery", bg: "#FFFEFB", ink: "#1A1A1A", muted: "#6B6B66", accent: "#1A1A1A", onAccent: "#FFFFFF", accentText: "#1A1A1A", card: "#FFFFFF", line: "#ECE8DF", hero: "#FFFEFB", onHero: "#1A1A1A", art: "#FBF3EF", radius: 22, head: "--font-dmserif", center: true },
} satisfies Record<string, Theme>;

export type ThemeKey = keyof typeof THEMES;
export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];
export const theme = (key: ThemeKey): Theme => THEMES[key] ?? THEMES.bloom;

/** Exposes theme tokens as CSS variables; Tailwind utilities (bg-bg, text-ink...) read them. */
export const themeVars = (t: Theme) =>
  ({
    "--t-bg": t.bg, "--t-ink": t.ink, "--t-muted": t.muted,
    "--t-accent": t.accent, "--t-on-accent": t.onAccent, "--t-accent-text": t.accentText,
    "--t-card": t.card, "--t-line": t.line, "--t-hero": t.hero, "--t-on-hero": t.onHero, "--t-art": t.art,
    "--t-radius": `${t.radius}px`,
    "--t-head": `var(${t.head}), var(--font-lao), serif`,
  }) as CSSProperties;

/* -------- Admin accent colors (admin UI only, never the storefront) -------- */

export const ADMIN_COLORS = {
  raspberry: { name: "ບົວເບີຣີ", a: "#C23659", s: "#FBE3EA", i: "#8F2342", bg: "#FBF4F5", b: "#E8CED6" },
  teal: { name: "ຂຽວອົມຟ້າ", a: "#0F6B5C", s: "#E3F1EE", i: "#0A5547", bg: "#F4F8F7", b: "#CFE0DC" },
  indigo: { name: "ມ່ວງຄາມ", a: "#4338CA", s: "#E8E7FB", i: "#2F2A94", bg: "#F6F6FD", b: "#D4D3F0" },
  orange: { name: "ສົ້ມ", a: "#C2570C", s: "#FDEBDD", i: "#8A3D06", bg: "#FCF6F0", b: "#EBD6C4" },
  forest: { name: "ຂຽວປ່າ", a: "#2F6B3A", s: "#E4F1E6", i: "#204C29", bg: "#F5F9F5", b: "#D3E3D5" },
  charcoal: { name: "ເທົາເຂັ້ມ", a: "#374151", s: "#E5E7EB", i: "#1F2937", bg: "#F5F5F6", b: "#D9DADD" },
};

export type AdminColorKey = keyof typeof ADMIN_COLORS;

/**
 * Admin palette: a preset, or a custom hue (0–359) from the slider.
 * Custom tones use OKLCH so every hue has the same perceived lightness:
 * white text on the accent keeps good contrast at any hue.
 */
export const adminVars = (key: AdminColorKey, hue?: number | null) => {
  if (hue != null) {
    const o = (l: number, c: number) => `oklch(${l} ${c} ${hue})`;
    return { "--a": o(0.5, 0.15), "--a-soft": o(0.95, 0.035), "--a-ink": o(0.38, 0.12), "--a-bg": o(0.985, 0.01), "--a-line": o(0.88, 0.045) } as CSSProperties;
  }
  const c = ADMIN_COLORS[key] ?? ADMIN_COLORS.raspberry;
  return { "--a": c.a, "--a-soft": c.s, "--a-ink": c.i, "--a-bg": c.bg, "--a-line": c.b } as CSSProperties;
};

/** Track background for the hue slider (same lightness/chroma as the custom accent). */
export const HUE_TRACK = `linear-gradient(to right, ${Array.from({ length: 13 }, (_, i) => `oklch(0.5 0.15 ${i * 30})`).join(", ")})`;
