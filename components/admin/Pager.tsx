"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";
import { PAGE_SIZE, pageList } from "@/lib/paging";

/**
 * Client-side paging, for small lists that are loaded whole (categories: reordering needs them all).
 * Big lists (products, cards, songs) are paged by the API instead; both use <Pager>.
 * `resetKey` = the current filters: when it changes, jump back to page 1 (derived during render, no effect needed).
 */
export function usePaged<T>(items: T[], resetKey = "", size = PAGE_SIZE) {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(state.key === resetKey ? state.page : 1, pages);
  const offset = (page - 1) * size;
  return {
    page,
    pages,
    offset,
    items: items.slice(offset, offset + size),
    setPage: (p: number) => setState({ key: resetKey, page: p }),
  };
}

/** Renders nothing when everything fits on one page. */
export function Pager({ page, pages, setPage: set }: { page: number; pages: number; setPage: (p: number) => void }) {
  if (pages <= 1) return null;
  // The screen stays where it is: only the list content changes (lists keep the previous page
  // on screen while the next one loads, so nothing jumps).
  const setPage = set;
  const round = "lift grid size-11 cursor-pointer place-items-center rounded-full border-2 font-semibold disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <nav aria-label="ເລືອກໜ້າ" className="flex items-center justify-center gap-1.5 py-2">
      <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="ໜ້າກ່ອນ" className={cx(round, "border-adm-line bg-white")}><Icon name="back" /></button>
      {pageList(page, pages).map((n, i) =>
        n === "…" ? (
          <span key={`gap${i}`} className="px-1 text-[#6E6268]">…</span>
        ) : (
          <button key={n} type="button" aria-current={n === page ? "page" : undefined} onClick={() => setPage(n)} className={cx(round, n === page ? "border-adm bg-adm text-white" : "border-adm-line bg-white")}>{n}</button>
        ),
      )}
      <button type="button" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="ໜ້າຖັດໄປ" className={cx(round, "border-adm-line bg-white")}><Icon name="chevron" /></button>
    </nav>
  );
}
