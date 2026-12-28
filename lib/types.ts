import type { BouquetDef } from "./bouquet";

/** Sprite sheet URL + layout of a generated bouquet (lib/bouquet.ts) */
export type CardBouquet = { url: string; def: BouquetDef };
/** In the card form: a bouquet chosen but not uploaded yet (uploaded once, when the card is saved). */
export type FormBouquet = CardBouquet & { pending?: string }; // key into pendingSheets (lib/bouquet.ts)

import type { AdminColorKey, ThemeKey } from "./themes";

// App data shapes (built from Supabase rows in lib/query/* and lib/store.ts).

export type ProductTag = "BESTSELLER" | "NEW" | "RECOMMENDED" | "PROMOTION";
/** Shown to customers: made to order / ready to deliver. null = not shown. */
export type Availability = "ORDER" | "READY";

export type Category = { id: number; name: string };

export type Product = {
  id: number;
  name: string;
  price: number;
  /** labels shown on the product (several allowed), e.g. ["BESTSELLER", "RECOMMENDED"] */
  tags: ProductTag[];
  availability: Availability | null;
  description: string | null;
  size: string | null;
  prepTime: string | null;
  categoryId: number | null;
  images: string[];
};

export type Contacts = {
  whatsapp: string | null;
  phone: string | null;
  lineId: string | null;
  messenger: string | null;
  tiktok: string | null;
  address: string | null;
  hours: string | null;
  /** Google Maps link */
  mapUrl: string | null;
};

export type ShopInfo = Contacts & {
  name: string;
  tagline: string | null;
  headline: string | null;
  theme: ThemeKey;
  /** Uploaded logo (header + browser tab icon); null = default leaf icon */
  logoUrl: string | null;
};

/** Storefront data (lib/store.ts) */
export type PublicShop = ShopInfo & { categories: Category[]; products: Product[] };

export type ShopSettings = ShopInfo & { adminColor: AdminColorKey; adminHue: number | null };
export type Me = { email: string; shop: ShopSettings };
/** cost = owner's cost price (admin-only table product_costs); null = not entered yet. */
export type AdminProduct = Product & { visible: boolean; cost: number | null };
export type AdminCategory = Category & { sort: number; productCount: number };

/* ---------------- Greeting cards & song library ---------------- */

export type Song = {
  id: number;
  title: string;
  url: string;
  duration: number | null;
  startSec: number;
  endSec: number | null;
  cardCount: number;
};

export type Card = {
  id: number;
  token: string;
  title: string;
  message: string;
  caption: string | null;
  eventDate: string | null; // ISO
  enabled: boolean;
  songId: number | null;
  songStart: number | null;
  songEnd: number | null;
  createdAt: string;
  images: string[];
  /** generated bouquet for the opening animation, or null */
  bouquet: CardBouquet | null;
};

/** Card page data (get_card() in supabase/schema.sql) */
export type PublicCard = {
  title: string;
  message: string;
  caption: string | null;
  date: string;
  images: string[];
  /** generated bouquet: assembles itself as the card's opening animation, then stays behind it */
  bouquet: CardBouquet | null;
  song: { title: string; url: string; start: number; end: number | null } | null;
  shop: { name: string; phone: string | null };
};

/* ---------------- Sales & costs (owner only) ---------------- */

/** One line in the sales log. Name/price/cost are copied at sale time. */
export type Sale = {
  id: number;
  soldOn: string; // YYYY-MM-DD
  productId: number | null;
  item: string;
  qty: number;
  unitPrice: number;
  unitCost: number | null;
  note: string | null;
  /** POS: lines saved together from one cart share this id. */
  bill: string | null;
  /** Made-to-order line: waits in the "ອໍເດີ" tab until fulfilled. */
  isOrder: boolean;
  fulfilledAt: string | null; // ISO; null = still waiting
  dueOn: string | null; // YYYY-MM-DD pickup / delivery date of an order line
  preparedAt: string | null; // ISO; set = prepared, waiting for pickup / delivery
  billNo: number; // readable bill number (#105), shared by every line of one cart
};

/** Order stage: being prepared → ready, waiting for pickup / delivery → delivered. */
export type OrderStage = "prepare" | "waiting" | "done";

/**
 * One bill in the delivery flow (the "ອໍເດີ" tab): its order lines plus, in a mixed bill, its
 * ພ້ອມສົ່ງ lines (sold ready, so they wait for delivery straight away).
 */
export type OrderBill = {
  key: string;
  billNo: number;
  soldOn: string;
  /** pickup / delivery date (sale date for old orders) */
  dueOn: string;
  note: string | null;
  fulfilledAt: string | null;
  lines: Sale[];
  /** order lines still to make: the bill can only be delivered once this is empty */
  toPrepare: Sale[];
  total: number;
};

/** A material purchase (history only, no stock). Unit cost = total / qty. */
export type PurchaseKind = "FLOWER" | "WRAP" | "RIBBON" | "DECOR" | "TOOL" | "DELIVERY" | "OTHER";

export type Purchase = {
  id: number;
  boughtOn: string; // YYYY-MM-DD
  item: string;
  qty: number;
  unit: string | null;
  total: number;
  note: string | null;
  kind: PurchaseKind | null;
  /** photo file names in the private receipts bucket (max 3) */
  images: string[];
  /** signed URL per file name (valid ~1 h; filled when the list is loaded) */
  imageUrls: Record<string, string>;
};

/** sales_summary() for a date range. */
export type SalesSummary = { count: number; qty: number; revenue: number; cost: number; noCost: number; purchases: number };

/* ---------------- Admin API envelopes ---------------- */

/** Paginated list response (backend/src/lib/pagination.ts → toPage). */
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; pages: number };

/** admin_stats() — counts for tab badges and summary tiles. */
export type Stats = { products: number; visibleProducts: number; categories: number; cards: number; enabledCards: number; songs: number };

/** every song, for the card form's dropdown. */
export type SongOption = Pick<Song, "id" | "title" | "url" | "startSec" | "endSec">;
