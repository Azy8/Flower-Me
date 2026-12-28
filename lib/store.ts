"use client";

import { useEffect, useState } from "react";
import { ApiError, unwrap } from "./api";
import { readDef } from "./bouquet";
import { isMapUrl } from "./contact";
import type { ShopInput } from "./schemas";
import { db, fileName, fileUrl } from "./supabase";
import type { Product, PublicCard, PublicShop, ShopInfo, ShopSettings } from "./types";

/* ---------------- Shop settings row ---------------- */

const SHOP_COLUMNS =
  "name,tagline,headline,theme,adminColor:admin_color,adminHue:admin_hue,logo,whatsapp,phone,lineId:line_id,messenger,tiktok,address,hours,mapUrl:map_url";

/** Shop settings (one row). `admin` = include the admin-only color fields. */
export async function getShopInfo(admin = false): Promise<ShopInfo | ShopSettings> {
  const { logo, adminColor, adminHue, ...s } = unwrap(await db().from("shop").select(SHOP_COLUMNS).eq("id", 1).single()) as unknown as ShopSettings & { logo: string | null };
  const info = { ...s, logoUrl: logo ? fileUrl(logo) : null };
  return admin ? { ...info, adminColor, adminHue } : info;
}

const blank = (v: string | null | undefined) => (v ? v.trim() || null : null);
const PHONE = /^\+?[0-9 ()-]{6,20}$/;
/** TikTok: accepts "@name", "name" or a profile URL; stores the bare username. */
const tiktokName = (s: string) => s.trim().replace(/^https?:\/\/(www\.|m\.)?tiktok\.com\//i, "").replace(/^@/, "").split(/[/?#]/)[0];

/**
 * Form values → `shop` table row. Same normalization and checks as the API version had
 * (the database CHECK constraints enforce them again). Bad values throw per-field errors.
 */
export function toShopRow(d: Partial<ShopInput>) {
  const fields: Record<string, string[]> = {};
  const row: Record<string, unknown> = {};
  if (d.name !== undefined) row.name = d.name.trim();
  if (d.tagline !== undefined) row.tagline = blank(d.tagline);
  if (d.headline !== undefined) row.headline = blank(d.headline);
  if (d.theme !== undefined) row.theme = d.theme;
  if (d.adminColor !== undefined) row.admin_color = d.adminColor;
  if (d.adminHue !== undefined) row.admin_hue = d.adminHue;
  if (d.logoUrl !== undefined) {
    // SECURITY: only a file from our own bucket, never an arbitrary URL.
    if (d.logoUrl && !d.logoUrl.startsWith(fileUrl(""))) fields.logoUrl = ["NOT_FOUND"];
    row.logo = d.logoUrl ? fileName(d.logoUrl) : null;
  }
  for (const k of ["whatsapp", "phone"] as const) {
    if (d[k] === undefined) continue;
    const v = blank(d[k]);
    if (v && !PHONE.test(v)) fields[k] = ["INVALID_PHONE"];
    row[k] = v;
  }
  if (d.lineId !== undefined) row.line_id = blank(d.lineId);
  if (d.messenger !== undefined) row.messenger = blank(d.messenger); // https:// is checked by the form + database
  if (d.tiktok !== undefined) {
    const v = blank(tiktokName(d.tiktok ?? ""));
    if (v && !/^[A-Za-z0-9._]{2,24}$/.test(v)) fields.tiktok = ["INVALID_TIKTOK"];
    row.tiktok = v;
  }
  if (d.address !== undefined) row.address = blank(d.address);
  if (d.hours !== undefined) row.hours = blank(d.hours);
  if (d.mapUrl !== undefined) {
    const v = blank(d.mapUrl);
    if (v && !isMapUrl(v)) fields.mapUrl = ["INVALID_MAP_URL"];
    row.map_url = v;
  }
  if (Object.keys(fields).length) throw new ApiError(400, "VALIDATION", fields);
  return row;
}

/* ---------------- Public storefront (visitors) ---------------- */

const PRODUCT_COLUMNS = "id,name,price,tags,availability,description,size,prepTime:prep_time,categoryId:category_id,images";

async function loadStorefront(): Promise<PublicShop> {
  const [info, categories, products] = await Promise.all([
    getShopInfo(),
    db().from("categories").select("id,name").order("sort").order("id").then(unwrap),
    // visible = true explicitly: a signed-in owner may read hidden products too (RLS), but visitors' view must not show them.
    db().from("products").select(PRODUCT_COLUMNS).eq("visible", true).order("sort").order("id", { ascending: false }).then(unwrap),
  ]);
  return {
    ...(info as ShopInfo),
    categories,
    products: (products as unknown as Product[]).map((p) => ({ ...p, images: p.images.map(fileUrl) })),
  };
}

/** One request set per page load, shared by every component (home page, product page, tab icon). */
let storefront: Promise<PublicShop> | null = null;
export const getStorefront = () =>
  (storefront ??= loadStorefront().catch((e) => {
    storefront = null; // let the next attempt retry
    throw e;
  }));

/** Called after an admin save, so the storefront shows the change on the next view. */
export const invalidateStorefront = () => {
  storefront = null;
};

type Loaded<T> = { data?: T; error?: unknown };

/** Client-side loader: the site is static, so data is fetched in the browser after the page loads. */
export function useStorefront(): Loaded<PublicShop> {
  const [state, setState] = useState<Loaded<PublicShop>>({});
  useEffect(() => {
    let alive = true;
    getStorefront().then(
      (data) => alive && setState({ data }),
      (error) => alive && setState({ error }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/* ---------------- Greeting card (visitors, by secret token) ---------------- */

const TOKEN = /^[A-Za-z0-9_-]{10,64}$/;
type CardRow = Omit<PublicCard, "song" | "bouquet"> & { bouquet: string | null; bouquetDef: unknown; song: { title: string; file: string; start: number; end: number | null } | null };

/** Never cached: a card is private and can be disabled at any time. null = missing or disabled. */
export async function getCard(token: string): Promise<PublicCard | null> {
  if (!TOKEN.test(token)) return null;
  const row = unwrap(await db().rpc("get_card", { p_token: token })) as CardRow | null;
  if (!row) return null;
  const { song, bouquet, bouquetDef, ...card } = row;
  const def = bouquet ? readDef(bouquetDef) : null;
  return {
    ...card,
    images: card.images.map(fileUrl),
    bouquet: bouquet && def ? { url: fileUrl(bouquet), def } : null,
    song: song && { title: song.title, url: fileUrl(song.file), start: song.start, end: song.end },
  };
}

/** Show the shop logo as the browser tab icon (static pages can't know it at build time). */
export function useTabIcon(url: string | null | undefined) {
  useEffect(() => {
    if (!url) return;
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')];
    const before = links.map((l) => l.getAttribute("href"));
    links.forEach((l) => l.setAttribute("href", url));
    return () => links.forEach((l, i) => l.setAttribute("href", before[i] ?? ""));
  }, [url]);
}
