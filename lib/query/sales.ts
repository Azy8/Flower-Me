"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, unwrap } from "@/lib/api";
import type { CheckoutOutput, PurchaseOutput } from "@/lib/schemas";
import { db, fileUrl, RECEIPTS } from "@/lib/supabase";
import { removeFiles, signedUrls } from "@/lib/upload";
import { invalidateStorefront } from "@/lib/store";
import type { Availability, OrderBill, Purchase, Sale, SalesSummary } from "@/lib/types";
import { qk, type RangeFilters } from "./keys";
import { likePattern, paged } from "./page";

/*
 * Sales log + material purchases. Owner only: every table here is protected by RLS
 * (supabase/migrations/20261210_sales_costs.sql), the browser checks are only for UX.
 */

/** update/delete that matched no row (missing, or not allowed by RLS) → 404 */
const one = (rows: unknown[]) => {
  if (!rows.length) throw new ApiError(404, "NOT_FOUND");
};

/* ---------------- Sales ---------------- */

const SALE_COLUMNS = "id,soldOn:sold_on,productId:product_id,item,qty,unitPrice:unit_price,unitCost:unit_cost,note,bill,isOrder:is_order,fulfilledAt:fulfilled_at,dueOn:due_on,preparedAt:prepared_at,billNo:bill_no";

export const useSales = (f: RangeFilters) =>
  useQuery({
    queryKey: qk.sales.list(f),
    queryFn: () =>
      paged(
        () => {
          let q = db().from("sales").select(SALE_COLUMNS, { count: "exact" }).gte("sold_on", f.from).lte("sold_on", f.to);
          if (f.q) q = q.ilike("item", likePattern(f.q));
          return q.order("sold_on", { ascending: false }).order("id", { ascending: false });
        },
        (r) => r as unknown as Sale,
        f.page,
      ),
    placeholderData: keepPreviousData,
  });

/** Totals for the range (revenue, cost of goods sold, purchases). */
export const useSalesSummary = (from: string, to: string) =>
  useQuery({
    queryKey: qk.sales.summary(from, to),
    queryFn: async () => unwrap(await db().rpc("sales_summary", { p_from: from, p_to: to })) as SalesSummary,
    placeholderData: keepPreviousData,
  });

/** A product whose ອໍເດີ / ພ້ອມສົ່ງ status was changed in the cart. */
export type StatusChange = { id: number; availability: Availability | null };

export type ProductOption = {
  id: number;
  name: string;
  price: number;
  cost: number | null;
  categoryId: number | null;
  visible: boolean;
  availability: Availability | null;
  images: string[];
};
type OptionRow = Omit<ProductOption, "cost"> & { costRow: { cost: number } | null };

/** Every product (hidden ones too: they can still be sold) with photo, price and cost, for the POS grid. */
export const useProductOptions = () =>
  useQuery({
    queryKey: qk.sales.productOptions,
    queryFn: async () => {
      const rows = unwrap(
        await db()
          .from("products")
          .select("id,name,price,categoryId:category_id,visible,availability,images,costRow:product_costs(cost)")
          .order("sort")
          .order("id", { ascending: false })
          .limit(1000),
      );
      return (rows as unknown as OptionRow[]).map(({ costRow, ...p }): ProductOption => ({ ...p, cost: costRow?.cost ?? null, images: p.images.map(fileUrl) }));
    },
  });

export function useSaleMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: qk.sales.all });
  return {
    /**
     * One cart = one bill: every line is inserted together (single request) with the same bill id.
     * `status` = products whose ອໍເດີ / ພ້ອມສົ່ງ was changed in the cart. They are updated FIRST:
     * that step is idempotent, so if the sale insert then fails and the owner taps save again,
     * nothing is recorded twice.
     */
    checkout: useMutation({
      mutationFn: async ({ status = [], ...d }: CheckoutOutput & { status?: StatusChange[] }) => {
        // One request per target value (at most 3: ORDER, READY, cleared).
        const groups = new Map<Availability | null, number[]>();
        for (const c of status) groups.set(c.availability, [...(groups.get(c.availability) ?? []), c.id]);
        for (const [availability, ids] of groups) unwrap(await db().from("products").update({ availability }).in("id", ids).select("id"));
        const bill = crypto.randomUUID();
        // Readable number for the whole cart (#105). null = not the owner (RLS would refuse the insert too).
        const billNo = unwrap(await db().rpc("next_bill_no")) as number | null;
        if (billNo == null) throw new ApiError(403, "NOT_SHOP_OWNER");
        const now = new Date().toISOString();
        unwrap(
          await db()
            .from("sales")
            .insert(
              d.lines.map((l) => ({
                bill,
                bill_no: billNo,
                sold_on: d.soldOn,
                product_id: l.productId,
                item: l.item,
                qty: l.qty,
                unit_price: l.unitPrice,
                unit_cost: l.unitCost,
                is_order: l.isOrder,
                due_on: d.dueOn, // the whole bill is delivered on this day
                // Every bill is delivered: ready lines go straight to "ລໍຖ້າສົ່ງ" (with the order lines, if any).
                prepared_at: l.isOrder ? null : now,
                note: d.note || null,
              })),
            ),
        );
      },
      onSuccess: (_d, vars) => {
        if (vars.status?.length) {
          invalidateStorefront(); // customers see the new badge on their next page load
          qc.invalidateQueries({ queryKey: qk.sales.productOptions });
          qc.invalidateQueries({ queryKey: qk.products.all });
        }
        return invalidate();
      },
    }),
    remove: useMutation({
      meta: { success: "ລຶບລາຍການແລ້ວ" },
      mutationFn: async (id: number) => one(unwrap(await db().from("sales").delete().eq("id", id).select("id"))),
      onSuccess: () => invalidate(),
    }),
  };
}

/* ---------------- Made-to-order queue ---------------- */

/** Lines in the delivery flow: order lines, and ready lines (sold with prepared_at set; sales before this change have it null). */
const IN_FLOW = "is_order.eq.true,prepared_at.not.is.null";

/** Group delivery-flow lines into bills (old rows without a bill id are a bill on their own). */
function toBills(rows: Sale[]): OrderBill[] {
  const bills = new Map<string, OrderBill>();
  for (const s of rows) {
    const key = s.bill ?? `line-${s.id}`;
    const b = bills.get(key) ?? { key, billNo: s.billNo, soldOn: s.soldOn, dueOn: s.soldOn, note: s.note, fulfilledAt: s.fulfilledAt, lines: [], toPrepare: [], total: 0 };
    if (s.dueOn) b.dueOn = s.dueOn; // old ready lines have no date: the sale date stands in
    b.lines.push(s);
    if (!s.preparedAt) b.toPrepare.push(s);
    b.total += s.qty * s.unitPrice;
    bills.set(key, b);
  }
  return [...bills.values()];
}

/** Waiting orders, soonest pickup first (ties: sold first). */
const byDue = (a: OrderBill, b: OrderBill) => a.dueOn.localeCompare(b.dueOn) || a.soldOn.localeCompare(b.soldOn) || a.lines[0].id - b.lines[0].id;

/**
 * Orders still waiting, oldest first. Shared by the "ອໍເດີ" tab and the badge on the admin's
 * "ໜ້າຂາຍ" button; refreshed every minute so the badge stays current while the admin is open.
 */
export const usePendingOrders = () =>
  useQuery({
    queryKey: qk.sales.pending,
    queryFn: async () => {
      const rows = unwrap(
        await db().from("sales").select(SALE_COLUMNS).or(IN_FLOW).is("fulfilled_at", null).order("sold_on").order("id").limit(500),
      );
      return toBills(rows as unknown as Sale[]).sort(byDue);
    },
    refetchInterval: 60_000,
  });

/** Last finished orders (to check or undo a mistaken "ສຳເລັດ"). */
export const useFulfilledOrders = () =>
  useQuery({
    queryKey: qk.sales.fulfilled,
    queryFn: async () => {
      const rows = unwrap(
        await db().from("sales").select(SALE_COLUMNS).not("fulfilled_at", "is", null).order("fulfilled_at", { ascending: false }).order("id").limit(60),
      );
      return toBills(rows as unknown as Sale[]).slice(0, 15);
    },
  });

/** Order lines prepared (→ waiting for delivery), or back to "prepare". */
export function usePrepareOrder() {
  const qc = useQueryClient();
  return useMutation({
    meta: { success: (v) => ((v as { done: boolean }).done ? "ຈັດກຽມແລ້ວ · ຍ້າຍໄປ “ລໍຖ້າສົ່ງ”" : "ຍ້າຍກັບໄປ “ຈັດກຽມ” ແລ້ວ") },
    mutationFn: async ({ ids, done }: { ids: number[]; done: boolean }) =>
      one(unwrap(await db().from("sales").update({ prepared_at: done ? new Date().toISOString() : null }).in("id", ids).eq("is_order", true).is("fulfilled_at", null).select("id"))),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sales.all }),
  });
}

/** Every line of one bill (the bill detail opened from the sales list). */
export const useBill = (billNo: number) =>
  useQuery({
    queryKey: qk.sales.bill(billNo),
    queryFn: async () => unwrap(await db().from("sales").select(SALE_COLUMNS).eq("bill_no", billNo).order("id")) as unknown as Sale[],
  });

/** Mark a whole bill delivered (or undo it): its order lines and its ready lines together. */
export function useFulfillOrder() {
  const qc = useQueryClient();
  return useMutation({
    meta: { success: (v) => ((v as { done: boolean }).done ? "ຈັດສົ່ງສຳເລັດ ✓" : "ຍ້າຍກັບໄປ “ລໍຖ້າສົ່ງ” ແລ້ວ") },
    mutationFn: async ({ ids, done }: { ids: number[]; done: boolean }) =>
      one(unwrap(await db().from("sales").update({ fulfilled_at: done ? new Date().toISOString() : null }).in("id", ids).or(IN_FLOW).not("prepared_at", "is", null).select("id"))),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sales.all }),
  });
}

/**
 * Cancel (part of) an open bill: the given lines are deleted, so they no longer count as sales.
 * Only lines still in the delivery flow and not delivered can go (a finished bill is never deleted here).
 */
export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    meta: { success: "ຍົກເລີກອໍເດີແລ້ວ" },
    mutationFn: async (ids: number[]) =>
      one(unwrap(await db().from("sales").delete().in("id", ids).or(IN_FLOW).is("fulfilled_at", null).select("id"))),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sales.all }),
  });
}

/* ---------------- Purchases ---------------- */

const PURCHASE_COLUMNS = "id,boughtOn:bought_on,item,qty,unit,total,note,kind,images";

export const usePurchases = (f: RangeFilters) =>
  useQuery({
    queryKey: qk.purchases.list(f),
    queryFn: async () => {
      const page = await paged(
        () => {
          let q = db().from("purchases").select(PURCHASE_COLUMNS, { count: "exact" }).gte("bought_on", f.from).lte("bought_on", f.to);
          if (f.q) q = q.ilike("item", likePattern(f.q));
          if (f.kind) q = f.kind === "none" ? q.is("kind", null) : q.eq("kind", f.kind);
          return q.order("bought_on", { ascending: false }).order("id", { ascending: false });
        },
        // numeric comes back as a number from PostgREST; Number() also covers a string just in case.
        (r) => ({ ...(r as unknown as Purchase), qty: Number((r as { qty: unknown }).qty), imageUrls: {} }),
        f.page,
      );
      // Photos are private: one request signs every photo on this page (links valid ~1 h).
      const urls = await signedUrls(page.items.flatMap((p) => p.images));
      return { ...page, items: page.items.map((p) => ({ ...p, imageUrls: urls })) };
    },
    staleTime: 10 * 60_000, // well inside the signed links' lifetime
    placeholderData: keepPreviousData,
  });

/** Sum paid for purchases matching the filters (all pages, not only the visible one). */
export const usePurchaseTotal = (f: Omit<RangeFilters, "page">) =>
  useQuery({
    queryKey: [...qk.purchases.all, "total", f],
    queryFn: async () => {
      let q = db().from("purchases").select("total").gte("bought_on", f.from).lte("bought_on", f.to);
      if (f.q) q = q.ilike("item", likePattern(f.q));
      if (f.kind) q = f.kind === "none" ? q.is("kind", null) : q.eq("kind", f.kind);
      const rows = unwrap(await q.limit(5000)) as { total: number }[];
      return rows.reduce((s, r) => s + r.total, 0);
    },
    placeholderData: keepPreviousData,
  });

const toPurchaseRow = (d: PurchaseOutput) => ({
  bought_on: d.boughtOn,
  item: d.item,
  qty: d.qty,
  unit: d.unit || null,
  total: d.total,
  note: d.note || null,
  kind: d.kind,
  images: d.images,
});

export function usePurchaseMutations() {
  const qc = useQueryClient();
  // Purchases also feed the "bought materials" tile on the sales page.
  const invalidate = () => Promise.all([qc.invalidateQueries({ queryKey: qk.purchases.all }), qc.invalidateQueries({ queryKey: qk.sales.all })]);
  return {
    save: useMutation({
      meta: { success: (v) => ((v as { id?: number }).id ? "ແກ້ໄຂລາຍການຊື້ແລ້ວ" : "ບັນທຶກລາຍການຊື້ແລ້ວ") },
      // `before` = photos the purchase had: the ones removed in the form are deleted from storage after saving.
      mutationFn: async ({ id, data, before = [] }: { id?: number; data: PurchaseOutput; before?: string[] }) => {
        const table = db().from("purchases");
        if (id) one(unwrap(await table.update(toPurchaseRow(data)).eq("id", id).select("id")));
        else unwrap(await table.insert(toPurchaseRow(data)));
        await removeFiles(before.filter((n) => !data.images.includes(n)), RECEIPTS);
      },
      onSuccess: invalidate,
    }),
    remove: useMutation({
      meta: { success: "ລຶບລາຍການຊື້ແລ້ວ" },
      mutationFn: async (p: Pick<Purchase, "id" | "images">) => {
        one(unwrap(await db().from("purchases").delete().eq("id", p.id).select("id")));
        await removeFiles(p.images, RECEIPTS); // best effort: an orphan photo is only wasted space
      },
      onSuccess: invalidate,
    }),
  };
}

/** Price per unit, rounded to whole kip. */
export const perUnit = (total: number, qty: number) => (qty > 0 ? Math.round(total / qty) : 0);
