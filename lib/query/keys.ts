/**
 * Query key factory: the only place cache keys are written.
 *
 * Keys are hierarchical arrays, and invalidation matches by prefix:
 *   invalidateQueries({ queryKey: qk.products.all })   → every products list page + every product detail
 *   invalidateQueries({ queryKey: qk.products.lists }) → only the list pages
 * Filter objects are part of the key, so each page/filter combination is cached separately.
 */

import type { Query } from "@tanstack/react-query";

/**
 * Extra invalidateQueries filter: skip one exact key.
 * Used after a delete: the deleted item's detail query is still on screen, and refetching it
 * would 404 and swap the page to "not found" before we navigate back to the list.
 */
export const except = (skip?: readonly unknown[]) =>
  skip ? { predicate: (q: Query) => JSON.stringify(q.queryKey) !== JSON.stringify(skip) } : {};

export type ProductFilters = { page: number; pageSize?: number; q?: string; categoryId?: number; tag?: string; visible?: boolean };
/** Date range (YYYY-MM-DD, inclusive) + optional name search, for the sales and purchases logs. */
export type RangeFilters = { page: number; from: string; to: string; q?: string; /** purchases only: type filter */ kind?: string };
export type CardFilters ={ page: number; status: "all" | "on" | "off"; from?: string; to?: string };

export const qk = {
  me: ["me"] as const,
  stats: ["stats"] as const,
  categories: ["categories"] as const,
  products: {
    all: ["products"] as const,
    lists: ["products", "list"] as const,
    list: (f: ProductFilters) => ["products", "list", f] as const,
    detail: (id: number) => ["products", "detail", id] as const,
  },
  cards: {
    all: ["cards"] as const,
    list: (f: CardFilters) => ["cards", "list", f] as const,
    detail: (id: number) => ["cards", "detail", id] as const,
  },
  sales: {
    all: ["sales"] as const,
    list: (f: RangeFilters) => ["sales", "list", f] as const,
    summary: (from: string, to: string) => ["sales", "summary", from, to] as const,
    /** made-to-order lines still waiting (also drives the notification badge) */
    pending: ["sales", "pending"] as const,
    fulfilled: ["sales", "fulfilled"] as const,
    bill: (billNo: number) => ["sales", "bill", billNo] as const,
    /** every product with price + cost, for the sale form's picker */
    productOptions: ["sales", "productOptions"] as const,
  },
  purchases: {
    all: ["purchases"] as const,
    list: (f: RangeFilters) => ["purchases", "list", f] as const,
  },
  songs: {
    all: ["songs"] as const,
    list: (page: number) => ["songs", "list", page] as const,
    options: ["songs", "options"] as const,
    detail: (id: number) => ["songs", "detail", id] as const,
  },
};
