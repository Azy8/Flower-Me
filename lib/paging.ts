/** Items per page, shared by the admin lists and the customer storefront. */
export const PAGE_SIZE = 10;

/**
 * Page buttons to draw: first, last, and the neighbours of the current page.
 *   pageList(5, 20) → [1, "…", 4, 5, 6, "…", 20]
 * Keeps the bar short on phones however many pages there are.
 */
export function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? (["…", n] as const) : [n]));
}
