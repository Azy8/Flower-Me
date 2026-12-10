import { toApiError } from "@/lib/api";
import { PAGE_SIZE } from "@/lib/paging";
import type { Page } from "@/lib/types";

type Res<R> = { data: R[] | null; error: { code?: string } | null; count: number | null; status: number };
/** A query built with `select(..., { count: "exact" })`, before `.range()`. */
type Ranged<R> = { range: (from: number, to: number) => PromiseLike<Res<R>> };

/**
 * Offset pagination → { items, total, page, pageSize, pages } (same envelope the API returned).
 * `build` is called again when the page is past the end (PostgREST answers 416 / PGRST103 there).
 */
export async function paged<R, T>(build: () => Ranged<R>, map: (r: R) => T, page: number, pageSize = PAGE_SIZE): Promise<Page<T>> {
  const from = (page - 1) * pageSize;
  let res = await build().range(from, from + pageSize - 1);
  if (res.error?.code === "PGRST103") res = await build().range(0, 0); // past the end: just get the total
  if (res.error) throw toApiError(res.error, res.status);
  const total = res.count ?? 0;
  const items = from < total ? (res.data ?? []).map(map) : [];
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Text typed in a search box → safe ILIKE pattern (%, _ and \ are matched literally). */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
