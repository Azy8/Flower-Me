/**
 * Public URLs of this site. One shop = one site, so no subdomains.
 * Static hosting (Firebase Hosting) has no dynamic routes, so ids travel in the query string.
 */
export const productPath = (id: number) => `/p?id=${id}`;
export const cardPath = (token: string) => `/c?t=${encodeURIComponent(token)}`;

/** Absolute URL (for chat messages and QR codes). Uses the address the site is opened on. */
export const siteUrl = (path: string) => `${typeof window === "undefined" ? process.env.NEXT_PUBLIC_SITE_URL ?? "" : window.location.origin}${path}`;
