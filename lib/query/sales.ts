"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, unwrap } from "@/lib/api";
import type { CheckoutOutput, PurchaseOutput } from "@/lib/schemas";
import { db, fileUrl } from "@/lib/supabase";
import { invalidateStorefront } from "@/lib/store";
import type { Availability, Purchase, Sale, SalesSummary } from "@/lib/types";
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

const SALE_COLUMNS = "id,soldOn:sold_on,productId:product_id,item,qty,unitPrice:unit_price,unitCost:unit_cost,note,bill";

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
    /** One cart = one bill: every line is inserted together (single request) with the same bill id. */
    checkout: useMutation({
      mutationFn: async (d: CheckoutOutput) => {
        const bill = crypto.randomUUID();
        unwrap(
          await db()
            .from("sales")
            .insert(
              d.lines.map((l) => ({
                bill,
                sold_on: d.soldOn,
                product_id: l.productId,
                item: l.item,
                qty: l.qty,
                unit_price: l.unitPrice,
                unit_cost: l.unitCost,
                note: d.note || null,
              })),
            ),
        );
      },
      onSuccess: () => invalidate(),
    }),
    remove: useMutation({
      mutationFn: async (id: number) => one(unwrap(await db().from("sales").delete().eq("id", id).select("id"))),
      onSuccess: () => invalidate(),
    }),
  };
}

/**
 * Switch a product between "made to order" / "ready" (or clear it) from the POS grid.
 * Optimistic: the button changes at once and rolls back if the save fails.
 */
export function useSetAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, availability }: { id: number; availability: Availability | null }) =>
      one(unwrap(await db().from("products").update({ availability }).eq("id", id).select("id"))),
    onMutate: async ({ id, availability }) => {
      await qc.cancelQueries({ queryKey: qk.sales.productOptions });
      const prev = qc.getQueryData<ProductOption[]>(qk.sales.productOptions);
      qc.setQueryData<ProductOption[]>(qk.sales.productOptions, (list) => list?.map((p) => (p.id === id ? { ...p, availability } : p)));
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(qk.sales.productOptions, ctx?.prev),
    onSettled: () => {
      invalidateStorefront(); // customers see the new badge on their next page load
      return Promise.all([qc.invalidateQueries({ queryKey: qk.sales.productOptions }), qc.invalidateQueries({ queryKey: qk.products.all })]);
    },
  });
}

/* ---------------- Purchases ---------------- */

const PURCHASE_COLUMNS = "id,boughtOn:bought_on,item,qty,unit,total,note";

export const usePurchases = (f: RangeFilters) =>
  useQuery({
    queryKey: qk.purchases.list(f),
    queryFn: () =>
      paged(
        () => {
          let q = db().from("purchases").select(PURCHASE_COLUMNS, { count: "exact" }).gte("bought_on", f.from).lte("bought_on", f.to);
          if (f.q) q = q.ilike("item", likePattern(f.q));
          return q.order("bought_on", { ascending: false }).order("id", { ascending: false });
        },
        // numeric comes back as a number from PostgREST; Number() also covers a string just in case.
        (r) => ({ ...(r as unknown as Purchase), qty: Number((r as { qty: unknown }).qty) }),
        f.page,
      ),
    placeholderData: keepPreviousData,
  });

/** Sum paid for purchases matching the filters (all pages, not only the visible one). */
export const usePurchaseTotal = (f: Omit<RangeFilters, "page">) =>
  useQuery({
    queryKey: [...qk.purchases.all, "total", f],
    queryFn: async () => {
      let q = db().from("purchases").select("total").gte("bought_on", f.from).lte("bought_on", f.to);
      if (f.q) q = q.ilike("item", likePattern(f.q));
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
});

export function usePurchaseMutations() {
  const qc = useQueryClient();
  // Purchases also feed the "bought materials" tile on the sales page.
  const invalidate = () => Promise.all([qc.invalidateQueries({ queryKey: qk.purchases.all }), qc.invalidateQueries({ queryKey: qk.sales.all })]);
  return {
    save: useMutation({
      mutationFn: async ({ id, data }: { id?: number; data: PurchaseOutput }) => {
        const table = db().from("purchases");
        if (id) one(unwrap(await table.update(toPurchaseRow(data)).eq("id", id).select("id")));
        else unwrap(await table.insert(toPurchaseRow(data)));
      },
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: async (id: number) => one(unwrap(await db().from("purchases").delete().eq("id", id).select("id"))),
      onSuccess: invalidate,
    }),
  };
}

/** Price per unit, rounded to whole kip. */
export const perUnit = (total: number, qty: number) => (qty > 0 ? Math.round(total / qty) : 0);
