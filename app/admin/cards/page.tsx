"use client";

import Link from "next/link";
import { useState } from "react";
import { LoadError } from "@/components/admin/form";
import { Pager } from "@/components/admin/Pager";
import { ListSkeleton } from "@/components/admin/Skeleton";
import { Icon } from "@/components/icons";
import { cx, fmtDate } from "@/lib/format";
import { useCards } from "@/lib/query/cards";
import type { CardFilters } from "@/lib/query/keys";
import { useStats } from "@/lib/query/shop";

type Status = CardFilters["status"];

export default function CardsPage() {
  const [f, setF] = useState<CardFilters>({ page: 1, status: "all", from: "", to: "" });
  const filter = (patch: Partial<Omit<CardFilters, "page">>) => setF((s) => ({ ...s, ...patch, page: 1 }));
  const cards = useCards(f); // status + date range are filtered by the API, page by page
  const { data: stats } = useStats();

  const tiles: [Status, string, number | undefined, string][] = [
    ["all", "ທັງໝົດ", stats?.cards, "text-[#2B2226]"],
    ["on", "ເປີດໃຊ້ງານ", stats?.enabledCards, "text-[#0A7A50]"],
    ["off", "ປິດໃຊ້ງານ", stats && stats.cards - stats.enabledCards, "text-[#6E6268]"],
  ];

  return (
    <main className="flex flex-col gap-3 px-4 pt-4 pb-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold">ກາດອວຍພອນ</h1>
        <Link href="/admin/cards/new" className="btn-primary min-h-11 text-sm"><Icon name="plus" size={18} />ສ້າງກາດໃໝ່</Link>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([key, label, n, color]) => (
          <button key={key} type="button" aria-pressed={f.status === key} onClick={() => filter({ status: key })} className={cx("cursor-pointer rounded-2xl border-2 bg-white py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,.08)] active:translate-y-0", f.status === key ? "border-adm" : "border-adm-line hover:border-adm/50")}>
            <div className={cx("text-2xl font-bold", color)}>{n ?? "–"}</div>
            <div className="text-xs text-[#6E6268]">{label}</div>
          </button>
        ))}
      </div>

      <div className="flex items-end gap-2 rounded-2xl border border-adm-line bg-white p-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-[#6E6268]">ຈາກວັນທີ<input type="date" className="field min-h-11" value={f.from} onChange={(e) => filter({ from: e.target.value })} /></label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-[#6E6268]">ຫາວັນທີ<input type="date" className="field min-h-11" value={f.to} onChange={(e) => filter({ to: e.target.value })} /></label>
        {(f.from || f.to) && <button type="button" onClick={() => filter({ from: "", to: "" })} className="min-h-11 cursor-pointer rounded-xl px-3 text-sm font-semibold text-adm">ລ້າງ</button>}
      </div>

      {/* First load: skeleton in the shape of the list. Later pages/filters keep the old rows (dimmed) until the new ones arrive. */}
      {cards.isPending ? (
        <ListSkeleton />
      ) : cards.isError ? (
        <LoadError onRetry={() => cards.refetch()} />
      ) : (
        <>
          <ul className={cx("overflow-hidden rounded-2xl border border-adm-line bg-white transition-opacity", cards.isPlaceholderData && "opacity-50")}>
            {cards.data.items.map((c) => (
              <li key={c.id} className="border-b border-adm-line last:border-0">
                {/* group: hovering the row also animates the thumbnail, title and arrow */}
                <Link
                  href={`/admin/cards/edit?id=${c.id}`}
                  className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors duration-200 before:absolute before:inset-y-2 before:left-0 before:w-1 before:scale-y-0 before:rounded-r-full before:bg-adm before:transition-transform hover:bg-adm-bg hover:before:scale-y-100 focus-visible:bg-adm-bg active:bg-adm-soft/60"
                >
                  <div className="grid size-11 flex-none place-items-center overflow-hidden rounded-xl bg-adm-soft text-xl transition-transform duration-200 group-hover:scale-105">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c.images[0] ? <img src={c.images[0]} alt="" className="size-full object-cover" /> : "💐"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold transition-colors group-hover:text-adm">{c.title}</div>
                    <div className="text-xs text-[#6E6268]">{fmtDate(c.createdAt)}</div>
                  </div>
                  <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", c.enabled ? "bg-[#E6F6EE] text-[#0A7A50]" : "bg-[#EEE] text-[#6E6268]")}>{c.enabled ? "ເປີດ" : "ປິດ"}</span>
                  <Icon name="chevron" size={18} className="flex-none text-[#B9AEB3] transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-adm" />
                </Link>
              </li>
            ))}
            {!cards.data.items.length && <li className="py-12 text-center text-[#6E6268]">{stats?.cards ? "ບໍ່ພົບກາດໃນຊ່ວງນີ້" : "ຍັງບໍ່ມີກາດ ກົດ “ສ້າງກາດໃໝ່”"}</li>}
          </ul>
          <Pager page={cards.data.page} pages={cards.data.pages} setPage={(page) => setF((s) => ({ ...s, page }))} />
        </>
      )}
    </main>
  );
}
