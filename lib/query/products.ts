"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, unwrap } from "@/lib/api";
import type { ProductOutput } from "@/lib/schemas";
import { invalidateStorefront } from "@/lib/store";
import { db, fileName, fileUrl } from "@/lib/supabase";
import type { AdminCategory, AdminProduct, ProductTag } from "@/lib/types";
import { removeFiles, uploadImages } from "@/lib/upload";
import { except, qk, type ProductFilters } from "./keys";
import { likePattern, paged } from "./page";

/* ---------------- Row mapping (snake_case table → app shape) ---------------- */

// Admin only: embeds the owner's cost price from product_costs (RLS: admins only; the public
// storefront uses its own column list in lib/store.ts and never touches product_costs).
export const PRODUCT_COLUMNS = "id,name,price,tags,availability,description,size,prepTime:prep_time,categoryId:category_id,visible,images,costRow:product_costs(cost)";
type ProductRow = Omit<AdminProduct, "images" | "cost"> & { images: string[]; costRow: { cost: number } | null };
export const toProduct = ({ costRow, ...r }: ProductRow): AdminProduct => ({ ...r, cost: costRow?.cost ?? null, images: r.images.map(fileUrl) });

// `cost` is not a products column: it is saved separately in useSaveProduct.
const toRow = (d: ProductOutput) => ({
  name: d.name,
  price: d.price,
  category_id: d.categoryId,
  tags: d.tags,
  availability: d.availability,
  description: d.description || null, // "" → null so the storefront hides it
  size: d.size || null,
  prep_time: d.prepTime || null,
  visible: d.visible,
  images: d.images.map(fileName),
});

/* ---------------- Queries (read) ---------------- */

export const useProducts = (f: ProductFilters) =>
  useQuery({
    queryKey: qk.products.list(f),
    queryFn: () =>
      paged(
        () => {
          let q = db().from("products").select(PRODUCT_COLUMNS, { count: "exact" }).order("sort").order("id", { ascending: false });
          if (f.q) q = q.ilike("name", likePattern(f.q)); // case-insensitive
          if (f.categoryId) q = q.eq("category_id", f.categoryId);
          if (f.tag) q = f.tag === "none" ? q.eq("tags", "{}") : q.contains("tags", [f.tag as ProductTag]);
          if (f.visible !== undefined) q = q.eq("visible", f.visible);
          return q;
        },
        (r) => toProduct(r as unknown as ProductRow),
        f.page,
        f.pageSize,
      ),
    // Keep showing the current page while the next one loads (no flash of a spinner between pages).
    placeholderData: keepPreviousData,
  });

export const useProduct = (id: number) =>
  useQuery({
    queryKey: qk.products.detail(id),
    queryFn: async () => toProduct(unwrap(await db().from("products").select(PRODUCT_COLUMNS).eq("id", id).single()) as unknown as ProductRow),
  });

export const useCategories = () =>
  useQuery({
    queryKey: qk.categories,
    queryFn: async () => {
      const rows = unwrap(await db().from("categories").select("id,name,sort,products(count)").order("sort").order("id"));
      return rows.map(({ products, ...c }): AdminCategory => ({ ...c, productCount: (products as { count: number }[])[0]?.count ?? 0 }));
    },
  });

/* ---------------- Mutations (write) ---------------- */

/** After a product write, everything derived from products is stale: lists, details, counts, storefront. */
function useInvalidateProducts() {
  const qc = useQueryClient();
  // skip: a key not to refetch (see `except`)
  return (skip?: readonly unknown[]) => {
    invalidateStorefront();
    return Promise.all([
      qc.invalidateQueries({ queryKey: qk.products.all, ...except(skip) }),
      qc.invalidateQueries({ queryKey: qk.categories }), // productCount per category
      qc.invalidateQueries({ queryKey: qk.stats }),
    ]);
  };
}

export function useSaveProduct() {
  const qc = useQueryClient();
  const invalidate = useInvalidateProducts();
  return useMutation({
    meta: { success: "ບັນທຶກສິນຄ້າແລ້ວ" },
    mutationFn: async ({ id, data }: { id?: number; data: ProductOutput }) => {
      const table = db().from("products");
      const row = toRow(data);
      // Photos the product had before this edit: the removed ones are deleted after saving.
      const before = id ? (await table.select("images").eq("id", id).maybeSingle()).data : null;
      const res = id
        ? await table.update(row).eq("id", id).select("id").single()
        : await table.insert(row).select("id").single();
      const productId = unwrap(res).id as number;
      if (before) await removeFiles((before.images as string[]).filter((n) => !row.images.includes(n)));
      // Cost price lives in its own owner-only table: set it, or clear it when the field is empty.
      const costs = db().from("product_costs");
      unwrap(
        data.cost == null
          ? await costs.delete().eq("product_id", productId)
          : await costs.upsert({ product_id: productId, cost: data.cost }),
      );
      return productId;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.sales.productOptions }); // sale form picks up new price/cost
      return invalidate();
    },
  });
}

export function useDeleteProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
meta: { success: "ລຶບສິນຄ້າແລ້ວ" },
    mutationFn: async (id: number) => {
      const rows = unwrap(await db().from("products").delete().eq("id", id).select("images"));
      if (!rows.length) throw new ApiError(404, "NOT_FOUND");
      await removeFiles(rows[0].images as string[]);
    },
    onSuccess: (_d, id) => invalidate(qk.products.detail(id)),
  });
}

/**
 * Optimistic update: flip the switch in every cached list page immediately,
 * roll back if the server refuses, and re-sync with the server either way.
 */
export function useToggleVisible() {
  const qc = useQueryClient();
  const invalidate = useInvalidateProducts();
  return useMutation({
    meta: { success: (v) => ((v as { visible: boolean }).visible ? "ສະແດງສິນຄ້າໃນໜ້າຮ້ານແລ້ວ" : "ເຊື່ອງສິນຄ້າແລ້ວ") },
    mutationFn: async ({ id, visible }: { id: number; visible: boolean }) => {
      const rows = unwrap(await db().from("products").update({ visible }).eq("id", id).select("id"));
      if (!rows.length) throw new ApiError(404, "NOT_FOUND");
    },
    onMutate: async ({ id, visible }) => {
      await qc.cancelQueries({ queryKey: qk.products.lists }); // an in-flight fetch must not overwrite our change
      const snapshot = qc.getQueriesData<{ items: AdminProduct[] }>({ queryKey: qk.products.lists });
      qc.setQueriesData<{ items: AdminProduct[] }>({ queryKey: qk.products.lists }, (page) =>
        page && { ...page, items: page.items.map((p) => (p.id === id ? { ...p, visible } : p)) },
      );
      return { snapshot }; // handed to onError as the third argument
    },
    onError: (_e, _vars, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => invalidate(),
  });
}

/* ---------------- Categories ---------------- */

function useInvalidateCategories() {
  const qc = useQueryClient();
  return () => {
    invalidateStorefront();
    return Promise.all([qc.invalidateQueries({ queryKey: qk.categories }), qc.invalidateQueries({ queryKey: qk.stats })]);
  };
}

/** update/delete that matched no row (missing, or not allowed by RLS) → 404 */
const one = (rows: unknown[]) => {
  if (!rows.length) throw new ApiError(404, "NOT_FOUND");
};

export function useCategoryMutations() {
  const invalidate = useInvalidateCategories();
  const opts = { onSuccess: invalidate };
  return {
    add: useMutation({
      meta: { success: "ເພີ່ມໝວດໝູ່ແລ້ວ" },
      mutationFn: async (c: { name: string; sort: number }) => void unwrap(await db().from("categories").insert(c)),
      ...opts,
    }),
    rename: useMutation({
      meta: { success: "ປ່ຽນຊື່ໝວດໝູ່ແລ້ວ" },
      mutationFn: async ({ id, name }: { id: number; name: string }) => one(unwrap(await db().from("categories").update({ name }).eq("id", id).select("id"))),
      ...opts,
    }),
    reorder: useMutation({
      mutationFn: async (ids: number[]) => void unwrap(await db().rpc("reorder_categories", { ids })),
      ...opts,
    }),
    remove: useMutation({
meta: { success: "ລຶບໝວດໝູ່ແລ້ວ" },
      mutationFn: async (id: number) => {
        // Refuse while products still use it (the foreign key also enforces this in the database).
        const { count } = await db().from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
        if (count) throw new ApiError(409, "CATEGORY_IN_USE", { count: [String(count)] });
        one(unwrap(await db().from("categories").delete().eq("id", id).select("id")));
      },
      ...opts,
    }),
  };
}

/* ---------------- Image upload (shared by products, cards and the logo) ---------------- */

export const useUploadImages = () => useMutation({ mutationFn: async (files: File[]) => ({ urls: await uploadImages(files) }) });
