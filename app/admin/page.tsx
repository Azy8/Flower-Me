"use client";

import Link from "next/link";
import { useState } from "react";
import { Switch } from "@/components/admin/AdminShell";
import { LoadError } from "@/components/admin/form";
import { Pager } from "@/components/admin/Pager";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { AvailabilityBadge } from "@/components/store/AvailabilityBadge";
import { ProductImage } from "@/components/store/ProductImage";
import { cx, kip, TAG_LABEL } from "@/lib/format";
import { useCategories, useProducts, useToggleVisible } from "@/lib/query/products";
import { useStats } from "@/lib/query/shop";
import { useDebounced } from "@/lib/use-debounced";

const pill = (on: boolean) =>
  cx("min-h-11 flex-none cursor-pointer whitespace-nowrap rounded-full border-2 px-4.5 text-sm font-bold", on ? "border-adm bg-adm text-white" : "border-adm-line bg-white");

type Filters = { q: string; cat: number | "all"; tag: string; page: number };

export default function ProductsPage() {
  const [f, setF] = useState<Filters>({ q: "", cat: "all", tag: "all", page: 1 });
  // Any filter change goes back to page 1; only the pager changes `page` on its own.
  const filter = (patch: Partial<Omit<Filters, "page">>) => setF((s) => ({ ...s, ...patch, page: 1 }));
  const q = useDebounced(f.q.trim());

  // The filters ARE the query key: each combination is fetched once and cached.
  const products = useProducts({
    page: f.page,
    q: q || undefined,
    categoryId: f.cat === "all" ? undefined : f.cat,
    tag: f.tag === "all" ? undefined : f.tag,
  });
  const categories = useCategories();
  const { data: stats } = useStats();
  const toggle = useToggleVisible();

  const catName = (id: number | null) => categories.data?.find((c) => c.id === id)?.name ?? "ບໍ່ມີໝວດ";
  const filtered = q || f.cat !== "all" || f.tag !== "all";

  return (
    <main className="flex flex-col gap-3 px-4 pt-4 pb-28">
      <div>
        <h1 className="text-[22px] font-bold">ຈັດການສິນຄ້າ</h1>
        {stats && <p className="mt-0.5 text-[13px] text-[#6E6268]">ທັງໝົດ {stats.products} ລາຍການ · ສະແດງໃນໜ້າຮ້ານ {stats.visibleProducts} ລາຍການ</p>}
      </div>

      <label className="flex h-[50px] items-center gap-2.5 rounded-[14px] border-2 border-adm-line bg-white px-3.5 text-[#6E6268]">
        <Icon name="search" />
        <span className="sr-only">ຄົ້ນຫາຊື່ສິນຄ້າ</span>
        <input type="search" placeholder="ຄົ້ນຫາຊື່ສິນຄ້າ" value={f.q} onChange={(e) => filter({ q: e.target.value })} className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2B2226] outline-none" />
      </label>

      <div className="flex gap-2 overflow-x-auto pb-0.5">
        <button type="button" className={pill(f.cat === "all")} onClick={() => filter({ cat: "all" })}>ທັງໝົດ</button>
        {categories.data?.map((c) => (
          <button key={c.id} type="button" className={pill(f.cat === c.id)} onClick={() => filter({ cat: c.id })}>{c.name}</button>
        ))}
      </div>

      <label className="flex items-center gap-2.5 text-[13px] text-[#6E6268]">
        ປ້າຍ
        <select value={f.tag} onChange={(e) => filter({ tag: e.target.value })} className="field flex-1 rounded-[14px]">
          <option value="all">ທັງໝົດ (ທຸກປ້າຍ)</option>
          {Object.entries(TAG_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          <option value="none">ບໍ່ມີປ້າຍ</option>
        </select>
      </label>

      {products.isPending ? (
        <Loading />
      ) : products.isError ? (
        <LoadError onRetry={() => products.refetch()} />
      ) : (
        <>
          {/* isPlaceholderData: still showing the previous page while the new one loads → dim it. */}
          <ul className={cx("flex flex-col gap-2 transition-opacity", products.isPlaceholderData && "opacity-50")}>
            {products.data.items.map((p) => (
              <li key={p.id} className="lift flex items-center gap-2.5 rounded-2xl border border-adm-line bg-white py-2 pr-2.5 pl-2 hover:border-adm/40">
                <Link href={`/admin/products/edit?id=${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="relative size-14 flex-none overflow-hidden rounded-xl bg-[#F4EEF0]"><ProductImage product={p} /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 leading-tight font-bold">
                      {p.name}
                      <AvailabilityBadge value={p.availability} className="px-2 text-[11px] shadow-none" />
                    </div>
                    <div className="mt-0.5 text-xs text-[#6E6268]">{catName(p.categoryId)} · {kip(p.price)}
                      {p.cost != null && <span className="text-[#8A7E84]"> · ທຶນ {kip(p.cost)}</span>}
                    </div>
                  </div>
                </Link>
                <div className="flex flex-col items-center">
                  <Switch checked={p.visible} onChange={(visible) => toggle.mutate({ id: p.id, visible })} label={`ສະແດງ ${p.name}`} />
                  <span className="text-[11px] text-[#6E6268]">{p.visible ? "ສະແດງ" : "ເຊື່ອງ"}</span>
                </div>
              </li>
            ))}
            {!products.data.items.length && (
              <li className="py-10 text-center text-[#6E6268]">
                {filtered ? "ບໍ່ພົບສິນຄ້າທີ່ກົງກັບການຄົ້ນຫາ" : categories.data?.length ? "ຍັງບໍ່ມີສິນຄ້າ ກົດ “ເພີ່ມ”" : "ເພີ່ມໝວດໝູ່ກ່ອນ ແລ້ວຈຶ່ງເພີ່ມສິນຄ້າໄດ້"}
              </li>
            )}
          </ul>
          <Pager page={products.data.page} pages={products.data.pages} setPage={(page) => setF((s) => ({ ...s, page }))} />
        </>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20">
        <div className="mx-auto flex max-w-3xl justify-end px-4">
          <Link href="/admin/products/new" className="pointer-events-auto flex min-h-14 items-center gap-2 rounded-full bg-adm px-6 text-[17px] font-bold text-white shadow-[0_8px_20px_rgba(0,0,0,.25)]">
            <Icon name="plus" size={22} />
            ເພີ່ມ
          </Link>
        </div>
      </div>
    </main>
  );
}
