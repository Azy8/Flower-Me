import type { Contacts } from "./types";

/** Lao local numbers ("020 5555 1234") -> international digits for wa.me ("8562055551234"). */
const intl = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("0") ? `856${d.slice(1)}` : d;
};

export type ContactLink = { kind: "whatsapp" | "phone" | "line" | "messenger" | "tiktok" | "map"; label: string; href: string };

/** Google Maps share/place links only (mirror of the backend allow-list). */
export const isMapUrl = (s: string) => {
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "maps.app.goo.gl" || h === "maps.google.com") return true;
    return (h === "goo.gl" || /^(www.)?google.[a-z.]{2,6}$/.test(h)) && u.pathname.startsWith("/maps");
  } catch {
    return false;
  }
};

/** Builds the contact links a shop has filled in; `message` is pre-typed for the customer. */
export function contactLinks(c: Contacts, message: string): ContactLink[] {
  const text = encodeURIComponent(message);
  const links: (ContactLink | false)[] = [
    !!c.whatsapp && { kind: "whatsapp", label: "WhatsApp", href: `https://wa.me/${intl(c.whatsapp)}?text=${text}` },
    !!c.phone && { kind: "phone", label: "ໂທ", href: `tel:${c.phone.replace(/[^\d+]/g, "")}` },
    !!c.lineId && {
      kind: "line",
      label: "LINE",
      // LINE OA (@id) supports a pre-filled message; personal IDs open the profile.
      href: c.lineId.startsWith("@")
        ? `https://line.me/R/oaMessage/${encodeURIComponent(c.lineId)}/?${text}`
        : `https://line.me/ti/p/~${encodeURIComponent(c.lineId)}`,
    },
    // Backend only stores https URLs, so this can never be a javascript: link.
    !!c.messenger && { kind: "messenger", label: "Messenger", href: c.messenger },
    // Stored as a validated bare username ([A-Za-z0-9._]).
    !!c.tiktok && { kind: "tiktok", label: "TikTok", href: `https://www.tiktok.com/@${encodeURIComponent(c.tiktok)}` },
    // Last: the shop's location. Re-checked here too, so only a Google Maps link is ever rendered.
    !!c.mapUrl && isMapUrl(c.mapUrl) && { kind: "map", label: "ແຜນທີ່", href: c.mapUrl },
  ];
  return links.filter((l): l is ContactLink => !!l);
}
