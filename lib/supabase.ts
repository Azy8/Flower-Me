import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client.
 *
 * SECURITY: only the PUBLIC publishable (anon) key is used here. It is meant to be visible in the browser;
 * every permission is enforced by Row Level Security in supabase/schema.sql.
 * WARNING: never put the service_role / secret key in this project (anything NEXT_PUBLIC_ ends up in the browser).
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const BUCKET = "media";
/** PRIVATE bucket for purchase photos (owner-only; shown through signed URLs). */
export const RECEIPTS = "receipts";

/** "Remember me": the session lives in localStorage (stays after closing the browser) or sessionStorage (tab only). */
const REMEMBER = "fm_remember";
export const setRemember = (remember: boolean) => localStorage.setItem(REMEMBER, remember ? "1" : "0");
const pick = () => (localStorage.getItem(REMEMBER) === "0" ? sessionStorage : localStorage);
const storage = {
  getItem: (k: string) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
    pick().setItem(k, v);
  },
  removeItem: (k: string) => {
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
  },
};

let client: SupabaseClient | undefined;

/** Created lazily: pages are pre-rendered at build time, where there is no browser storage. */
export function db() {
  if (!client) {
    if (!URL || !KEY) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (.env.local)");
    client = createClient(URL, KEY, { auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  }
  return client;
}

/* ---------------- Files (public bucket) ---------------- */

/** The database stores bare file names (<uuid>.<ext>); the UI works with full public URLs. */
export const fileUrl = (name: string) => `${URL}/storage/v1/object/public/${BUCKET}/${name}`;
export const fileName = (url: string) => url.slice(url.lastIndexOf("/") + 1);
