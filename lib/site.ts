/**
 * Public URLs of this site. One shop = one site, so no subdomains.
 * Static hosting (Firebase Hosting) has no dynamic routes, so ids travel in the query string.
 */
export const productPath = (id: number) => `/p?id=${id}`;
export const cardPath = (token: string) => `/c?t=${encodeURIComponent(token)}`;

/**
 * Public address for links that leave the site (QR codes, chat messages).
 * NEXT_PUBLIC_SITE_URL (.env.production) pins it, e.g. to the firebaseapp.com domain that opens on
 * every phone network, whichever address the admin happens to be opened on. Unset (local dev) =
 * the address the site is opened on.
 */
const PUBLIC_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");

/** Absolute URL (for chat messages and QR codes). */
export const siteUrl = (path: string) => `${PUBLIC_ORIGIN || (typeof window === "undefined" ? "" : window.location.origin)}${path}`;
