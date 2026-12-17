import type { Availability, ProductTag, PurchaseKind } from "./types";

/** 750000 -> "750.000 ₭" (Lao convention: dot thousands separator) */
export const kip = (n: number) => `${n.toLocaleString("de-DE")} ₭`;

export const TAG_LABEL: Record<ProductTag, string> = { BESTSELLER: "ຂາຍດີ", NEW: "ໃໝ່", RECOMMENDED: "ແນະນຳ", PROMOTION: "ໂປຣໂມຊັນ" };

export const PURCHASE_KIND_LABEL: Record<PurchaseKind, string> = {
  FLOWER: "ດອກໄມ້",
  WRAP: "ເຈ້ຍຫໍ່ / ຖົງ",
  RIBBON: "ໂບ / ລິບບິ້ນ",
  DECOR: "ຂອງຕົກແຕ່ງ",
  TOOL: "ອຸປະກອນ",
  DELIVERY: "ຄ່າສົ່ງ",
  OTHER: "ອື່ນໆ",
};

export const AVAILABILITY_LABEL: Record<Availability, string> = { ORDER: "ອໍເດີ", READY: "ພ້ອມສົ່ງ" };

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** ISO date -> "20.10.2026" */
export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
};

/** 75 -> "1:15" */
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/** 75 -> "01:15" (fixed-width, used by the time input mask) */
export const mmssPad = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/**
 * Time input mask: keeps digits only and fills them in from the right, like a cash register.
 *   "1" -> "00:01", "19" -> "00:19", "195" -> "01:95", "" -> ""
 * Returns null when it would exceed 4 digits (the keystroke is ignored).
 */
export const maskTime = (input: string): string | null => {
  const digits = input.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return "";
  if (digits.length > 4) return null;
  const p = digits.padStart(4, "0");
  return `${p.slice(0, 2)}:${p.slice(2)}`;
};

/** Masked "MM:SS" -> seconds. Seconds over 59 roll over ("01:95" -> 155 = 02:35). "" -> null */
export const timeToSec = (s: string) => {
  const m = s.match(/^(\d+):(\d+)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
