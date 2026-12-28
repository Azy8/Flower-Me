import { z } from "zod";
import { readDef, type BouquetDef } from "@/lib/bouquet";
import { ADMIN_COLORS, THEMES, type AdminColorKey, type ThemeKey } from "@/lib/themes";
import type { Card, AdminProduct, Purchase, Song, ShopSettings } from "@/lib/types";
import { isMapUrl } from "./contact";

/**
 * Form schemas (React Hook Form + zodResolver).
 *
 * They mirror backend/src/routes/admin/* so users get instant feedback in Lao. The backend still
 * validates everything again: client-side checks are for UX, never for security.
 *
 * Each schema has two types:
 *   z.input  → what the form fields hold (e.g. price as the string typed in the input)
 *   z.output → what we send to the API after `.transform()` (price as a number)
 * RHF's handleSubmit receives the output type.
 */

const max = (n: number) => `ບໍ່ເກີນ ${n} ຕົວອັກສອນ`;
const text = (n: number) => z.string().trim().max(n, max(n));
const required = (n: number, msg: string) => z.string().trim().min(1, msg).max(n, max(n));
const fileUrl = z.string();

/** Converts an API object's nulls into "" so every input is controlled from the first render. */
const blank = (v: string | null | undefined) => v ?? "";

/* ---------------- Money / dates (shared) ---------------- */

const MAX_KIP = 2_000_000_000; // same limit as the database CHECK constraints
/** Whole kip typed in a text input (digits only) → number. */
const kipAmount = z
  .string()
  .regex(/^\d+$/, "ກະລຸນາໃສ່ເປັນຕົວເລກ")
  .transform(Number)
  .refine((n) => n <= MAX_KIP, "ຈຳນວນເງິນຫຼາຍເກີນໄປ");
/** Optional kip amount: "" → null. */
const optionalKip = z.union([z.literal("").transform(() => null), kipAmount]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "ກະລຸນາເລືອກວັນທີ");

/** Today as YYYY-MM-DD in the device's local time (the shop's own phone/computer). */
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/* ---------------- Product ---------------- */

export const ProductSchema = z.object({
  name: required(120, "ກະລຸນາໃສ່ຊື່ສິນຄ້າ"),
  price: z
    .string()
    .regex(/^\d+$/, "ກະລຸນາໃສ່ລາຄາເປັນຕົວເລກ")
    .transform(Number),
  categoryId: z.number({ error: "ກະລຸນາເລືອກໝວດໝູ່" }).int().positive("ກະລຸນາເລືອກໝວດໝູ່"),
  // Several labels per product; duplicates removed (the DB caps the array at 4 = one of each).
  tags: z
    .array(z.enum(["BESTSELLER", "NEW", "RECOMMENDED", "PROMOTION"]))
    .max(4)
    .transform((t) => [...new Set(t)]),
  availability: z.enum(["ORDER", "READY"]).nullable(),
  description: text(2000),
  size: text(60),
  prepTime: text(60),
  // Owner-only cost price; "" = not entered (stored in product_costs, never shown to customers).
  cost: optionalKip,
  visible: z.boolean(),
  images: z.array(fileUrl).max(8, "ສູງສຸດ 8 ຮູບ"),
});
export type ProductInput = z.input<typeof ProductSchema>;
export type ProductOutput = z.output<typeof ProductSchema>;

export const productDefaults = (p: AdminProduct | undefined, firstCategoryId?: number): ProductInput => ({
  name: p?.name ?? "",
  price: p ? String(p.price) : "",
  categoryId: p?.categoryId ?? firstCategoryId ?? 0,
  tags: p?.tags ?? [],
  availability: p?.availability ?? null,
  description: blank(p?.description),
  size: blank(p?.size),
  prepTime: blank(p?.prepTime),
  cost: p?.cost == null ? "" : String(p.cost),
  visible: p?.visible ?? true,
  images: p?.images ?? [],
});

/* ---------------- POS checkout (one cart = one bill) ---------------- */

const CartLine = z.object({
  productId: z.number().int().positive().nullable(), // null = item typed by hand (custom order)
  item: required(120, "ກະລຸນາໃສ່ຊື່ສິນຄ້າ"),
  qty: z.number().int().min(1, "ຈຳນວນຢ່າງໜ້ອຍ 1").max(9999, "ຈຳນວນຫຼາຍເກີນໄປ"),
  unitPrice: z.number().int().min(0).max(MAX_KIP, "ຈຳນວນເງິນຫຼາຍເກີນໄປ"),
  unitCost: z.number().int().min(0).max(MAX_KIP).nullable(),
  isOrder: z.boolean(), // made to order → waits in the "ອໍເດີ" tab
});
export type CartLineValue = z.infer<typeof CartLine>;

export const CheckoutSchema = z.object({
  lines: z.array(CartLine).min(1, "ຕະກ້າຫວ່າງ").max(100, "ສິນຄ້າໃນບິນຫຼາຍເກີນໄປ"),
  soldOn: isoDate,
  dueOn: isoDate, // pickup / delivery date of the whole bill (the cart sends today when left empty)
  /** customer name (+ anything else to remember), required on every bill; stored in sales.note */
  note: required(300, "ກະລຸນາໃສ່ຊື່ລູກຄ້າ"),
});
export type CheckoutOutput = z.output<typeof CheckoutSchema>;

/** Custom (hand-typed) item added to the cart. */
export const CustomItemSchema = z.object({
  item: required(120, "ກະລຸນາໃສ່ຊື່ສິນຄ້າ"),
  unitPrice: kipAmount,
  unitCost: optionalKip,
});
export type CustomItemInput = z.input<typeof CustomItemSchema>;
export type CustomItemOutput = z.output<typeof CustomItemSchema>;

/* ---------------- Purchase (material cost history) ---------------- */

export const PurchaseSchema = z.object({
  item: required(120, "ກະລຸນາໃສ່ຊື່ອຸປະກອນ"),
  // Decimals allowed (e.g. 1.5 kg), up to 2 places like the database column.
  qty: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "ໃສ່ຕົວເລກ ເຊັ່ນ 10 ຫຼື 1.5")
    .transform(Number)
    .refine((n) => n > 0 && n <= 1_000_000, "ຈຳນວນຕ້ອງຫຼາຍກວ່າ 0"),
  unit: text(20),
  total: kipAmount,
  boughtOn: isoDate,
  note: text(300),
  kind: z.enum(["FLOWER", "WRAP", "RIBBON", "DECOR", "TOOL", "DELIVERY", "OTHER"]).nullable(),
  // photo file names in the private receipts bucket (uploaded before saving)
  images: z.array(z.string().regex(/^[0-9a-f-]{36}\.(webp|jpg)$/)).max(3, "ສູງສຸດ 3 ຮູບ"),
});
export type PurchaseInput = z.input<typeof PurchaseSchema>;
export type PurchaseOutput = z.output<typeof PurchaseSchema>;

export const purchaseDefaults = (p?: Purchase): PurchaseInput => ({
  item: p?.item ?? "",
  qty: p ? String(p.qty) : "",
  unit: blank(p?.unit),
  total: p ? String(p.total) : "",
  boughtOn: p?.boughtOn ?? todayIso(),
  note: blank(p?.note),
  kind: p?.kind ?? null,
  images: p?.images ?? [],
});

/* ---------------- Category ---------------- */

export const CategorySchema = z.object({ name: required(60, "ກະລຸນາໃສ່ຊື່ໝວດໝູ່") });

/* ---------------- Song segment (shared rule) ---------------- */

/** Cross-field rule: the end of a segment must come after its start. Error shows under `endKey`. */
const endAfterStart =
  <K extends string>(startKey: K, endKey: K) =>
  (d: Record<K, number | null>, ctx: z.RefinementCtx) => {
    const [s, e] = [d[startKey], d[endKey]];
    if (s != null && e != null && e <= s) ctx.addIssue({ code: "custom", path: [endKey], message: "ເວລາຈົບຕ້ອງຢູ່ຫຼັງເວລາເລີ່ມ" });
  };

/* ---------------- Card ---------------- */

export const CardSchema = z
  .object({
    title: required(150, "ກະລຸນາໃສ່ຫົວຂໍ້"),
    message: text(5000),
    caption: text(100),
    eventDate: z.string(), // "" = not set (the card shows its creation date)
    enabled: z.boolean(),
    songId: z.number().nullable(),
    songStart: z.number().int().min(0).nullable(),
    songEnd: z.number().int().nullable(),
    images: z.array(fileUrl).max(5, "ສູງສຸດ 5 ຮູບ"),
    // null = no bouquet animation. def is checked again by readDef() wherever it is read back.
    // pending = generated sheet not uploaded yet (CardForm uploads it on save, so only the final one is stored).
    bouquet: z
      .object({ url: z.string(), def: z.custom<BouquetDef>((v) => readDef(v) !== null), pending: z.string().optional() })
      .nullable(),
  })
  .superRefine(endAfterStart("songStart", "songEnd"))
  .transform((d) => ({ ...d, eventDate: d.eventDate || null }));
export type CardInput = z.input<typeof CardSchema>;
export type CardOutput = z.output<typeof CardSchema>;

export const cardDefaults = (c?: Card): CardInput => ({
  title: c?.title ?? "",
  message: c?.message ?? "",
  caption: blank(c?.caption),
  eventDate: c?.eventDate?.slice(0, 10) ?? "",
  enabled: c?.enabled ?? true,
  songId: c?.songId ?? null,
  songStart: c?.songStart ?? null,
  songEnd: c?.songEnd ?? null,
  images: c?.images ?? [],
  bouquet: c?.bouquet ?? null,
});

/* ---------------- Songs ---------------- */

export const SONG_MAX_MB = 15;

export const SongUploadSchema = z
  .object({
    // z.custom: File is a browser object, not JSON. The `typeof File` guard keeps server rendering safe.
    file: z
      .custom<File>((v) => typeof File !== "undefined" && v instanceof File, "ກະລຸນາເລືອກໄຟລ໌ເພງ")
      .refine((f) => f.size <= SONG_MAX_MB * 1024 * 1024, `ໄຟລ໌ໃຫຍ່ເກີນ ${SONG_MAX_MB}MB`),
    title: required(150, "ກະລຸນາໃສ່ຊື່ເພງ"),
    // Optional default segment: left untouched = the whole song (0 → end).
    startSec: z.number().int().min(0),
    endSec: z.number().int().nullable(),
  })
  .superRefine(endAfterStart("startSec", "endSec"));
export type SongUploadInput = z.input<typeof SongUploadSchema>;
export type SongUploadOutput = z.output<typeof SongUploadSchema>;

export const SongEditSchema = z
  .object({
    title: required(150, "ກະລຸນາໃສ່ຊື່ເພງ"),
    startSec: z.number().int().min(0),
    endSec: z.number().int().nullable(),
  })
  .superRefine(endAfterStart("startSec", "endSec"));
export type SongEditInput = z.input<typeof SongEditSchema>;
export type SongEditOutput = z.output<typeof SongEditSchema>;

export const songEditDefaults = (s: Song): SongEditInput => ({ title: s.title, startSec: s.startSec, endSec: s.endSec });

/* ---------------- Shop settings ---------------- */

export const ShopSchema = z.object({
  name: required(100, "ກະລຸນາໃສ່ຊື່ຮ້ານ"),
  tagline: text(150),
  headline: text(200),
  // Enums built from the theme registry: adding a theme there automatically makes it valid here.
  theme: z.enum(Object.keys(THEMES) as [ThemeKey, ...ThemeKey[]]),
  adminColor: z.enum(Object.keys(ADMIN_COLORS) as [AdminColorKey, ...AdminColorKey[]]),
  adminHue: z.number().int().min(0).max(359).nullable(),
  logoUrl: z.string().nullable(), // set by <LogoPicker> from our own upload API
  whatsapp: text(30),
  phone: text(30),
  lineId: text(50),
  messenger: text(300).refine((v) => !v || v.startsWith("https://"), "ຕ້ອງຂຶ້ນຕົ້ນດ້ວຍ https://"),
  tiktok: text(100),
  address: text(200),
  hours: text(100),
  // Same allow-list as the backend (lib/validators.ts isMapUrl): Google Maps links only.
  mapUrl: text(300).refine((v) => !v || isMapUrl(v), "ຕ້ອງເປັນລິ້ງ Google Maps ເຊັ່ນ https://maps.app.goo.gl/..."),
});
export type ShopInput = z.input<typeof ShopSchema>;

export const shopDefaults = (s: ShopSettings): ShopInput => ({
  name: s.name,
  tagline: blank(s.tagline),
  headline: blank(s.headline),
  theme: s.theme,
  adminColor: s.adminColor,
  adminHue: s.adminHue,
  logoUrl: s.logoUrl,
  whatsapp: blank(s.whatsapp),
  phone: blank(s.phone),
  lineId: blank(s.lineId),
  messenger: blank(s.messenger),
  tiktok: blank(s.tiktok),
  address: blank(s.address),
  hours: blank(s.hours),
  mapUrl: blank(s.mapUrl),
});

/* ---------------- Login ---------------- */

export const LoginSchema = z.object({
  email: z.email("ອີເມວບໍ່ຖືກຕ້ອງ"),
  password: z.string().min(1, "ກະລຸນາໃສ່ລະຫັດຜ່ານ"),
  remember: z.boolean(),
});
export type LoginInput = z.input<typeof LoginSchema>;

/* ---------------- Signup / password (mirror backend/src/routes/auth.ts) ---------------- */

const utf8Bytes = (s: string) => new TextEncoder().encode(s).length;

/** 10+ characters; bcrypt reads at most 72 bytes (Lao letters are 3 bytes each). */
export const NewPassword = z
  .string()
  .min(10, "ລະຫັດຜ່ານຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ")
  .refine((s) => utf8Bytes(s) <= 72, "ລະຫັດຜ່ານຍາວເກີນໄປ");

const confirmMatches = (d: { password: string; confirm: string }, ctx: z.RefinementCtx) => {
  if (d.password !== d.confirm) ctx.addIssue({ code: "custom", path: ["confirm"], message: "ລະຫັດຜ່ານທັງສອງຊ່ອງບໍ່ກົງກັນ" });
};

/** Subdomain: same rule as the backend's Slug (3–30 chars, a-z 0-9 and "-", not at the ends). */
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

export const SignupSchema = z
  .object({
    name: z.string().trim().min(1, "ກະລຸນາໃສ່ຊື່ຮ້ານ").max(100, "ຊື່ຮ້ານຍາວເກີນໄປ"),
    slug: z.string().trim().toLowerCase().regex(SLUG_RE, "ໃຊ້ a-z, 0-9 ແລະ - ໄດ້ 3–30 ຕົວ (ບໍ່ຂຶ້ນຕົ້ນ ຫຼື ລົງທ້າຍດ້ວຍ -)"),
    email: z.email("ອີເມວບໍ່ຖືກຕ້ອງ"),
    password: NewPassword,
    confirm: z.string(),
  })
  .superRefine(confirmMatches);
export type SignupInput = z.input<typeof SignupSchema>;

export const ForgotSchema = z.object({ email: z.email("ອີເມວບໍ່ຖືກຕ້ອງ") });
export type ForgotInput = z.input<typeof ForgotSchema>;

export const ResetSchema = z.object({ password: NewPassword, confirm: z.string() }).superRefine(confirmMatches);
export type ResetInput = z.input<typeof ResetSchema>;

export const ChangePasswordSchema = z
  .object({ current: z.string().min(1, "ກະລຸນາໃສ່ລະຫັດຜ່ານປັດຈຸບັນ"), password: NewPassword, confirm: z.string() })
  .superRefine(confirmMatches)
  .refine((d) => d.current !== d.password, { path: ["password"], message: "ລະຫັດຜ່ານໃໝ່ຕ້ອງບໍ່ຊ້ຳກັບອັນເກົ່າ" });
export type ChangePasswordInput = z.input<typeof ChangePasswordSchema>;

export const PlatformLoginSchema = LoginSchema.omit({ remember: true });
export type PlatformLoginInput = z.input<typeof PlatformLoginSchema>;
