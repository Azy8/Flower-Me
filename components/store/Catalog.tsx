"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { AvailabilityBadge } from "@/components/store/AvailabilityBadge";
import { cx, kip, TAG_LABEL } from "@/lib/format";
import { PAGE_SIZE, pageList } from "@/lib/paging";
import type { Layout } from "@/lib/themes";
import type { Category, Product, ProductTag } from "@/lib/types";
import { ProductImage } from "./ProductImage";
import { ProductLink } from "./ProductModal";

type Group = { id: number | null; name: string; items: Product[] };
type Props = { products: Product[]; categories: Category[]; layout: Layout };

const GRID = "grid grid-cols-2 gap-3.5 @3xl:grid-cols-3 @5xl:grid-cols-4";

/** Category filter + product list. The only client-side part of the storefront. */
export function Catalog({ products, categories, layout }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [tag, setTag] = useState<ProductTag | "all">("all");
  const [page, setPage] = useState(1);

  const groups = useMemo<Group[]>(() => {
    const list: Group[] = categories.map((c) => ({ ...c, items: products.filter((p) => p.categoryId === c.id) }));
    const known = new Set(categories.map((c) => c.id));
    list.push({ id: -1, name: "ອື່ນໆ", items: products.filter((p) => p.categoryId === null || !known.has(p.categoryId)) });
    return list.filter((g) => g.items.length);
  }, [products, categories]);

  if (!products.length) return <p id="list" className="scroll-mt-4 px-4 py-16 text-center text-muted">ຮ້ານກຳລັງເພີ່ມແບບໃໝ່ ໄວໆນີ້</p>;

  const catName = (p: Product) => groups.find((g) => g.items.includes(p))?.name ?? "";

  // "Sections" shows every category as its own block instead of a filter.
  if (layout === "sections") {
    return (
      <main id="list" className="mx-auto max-w-6xl scroll-mt-4 px-4 pb-2">
        {groups.map((g) => (
          <section key={g.id} className="mt-7">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-head text-2xl font-bold">{g.name}</h2>
              <span className="text-[13px] text-muted">{g.items.length} ແບບ</span>
            </div>
            <SectionItems group={g} layout={layout} />
          </section>
        ))}
      </main>
    );
  }

  const inCat = active === null ? products : (groups.find((g) => g.id === active)?.items ?? []);
  const filtered = tag === "all" ? inCat : inCat.filter((p) => p.tag === tag);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const items = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const tabs: Group[] = [{ id: null, name: "ທັງໝົດ", items: products }, ...groups];
  const usedTags = (Object.keys(TAG_LABEL) as ProductTag[]).filter((t) => products.some((p) => p.tag === t));

  const goTo = (n: number) => {
    setPage(n);
    document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      {groups.length > 1 && <CategoryNav tabs={tabs} active={active} onPick={(id) => { setActive(id); setPage(1); }} layout={layout} />}
      <main id="list" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-4 pb-2">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          {(layout === "magazine" || layout === "gallery") && <h2 className="font-head text-2xl font-bold">ແບບດອກໄມ້ຂອງຮ້ານ</h2>}
          {usedTags.length > 0 && (
            <label className="ml-auto flex items-center gap-2 text-sm text-muted">
              ປ້າຍ
              <select value={tag} onChange={(e) => { setTag(e.target.value as ProductTag | "all"); setPage(1); }} className="min-h-11 rounded-full border-2 border-line bg-card px-3 text-ink">
                <option value="all">ທັງໝົດ (ທຸກປ້າຍ)</option>
                {usedTags.map((t) => <option key={t} value={t}>{TAG_LABEL[t]}</option>)}
              </select>
            </label>
          )}
        </div>
        {items.length ? (
          <div className={layout === "market" ? "flex flex-col @3xl:grid @3xl:grid-cols-2 @3xl:gap-x-8" : cx(GRID, layout === "gallery" && "@5xl:grid-cols-5")}>
            {items.map((p, i) => <Item key={p.id} p={p} i={i} layout={layout} cat={catName(p)} />)}
          </div>
        ) : (
          <p className="py-10 text-center text-muted">ບໍ່ມີສິນຄ້າທີ່ມີປ້າຍນີ້ໃນໝວດນີ້</p>
        )}
        {pages > 1 && (
          <nav aria-label="ເລືອກໜ້າ" className="mt-6 flex items-center justify-center gap-2">
            <button type="button" disabled={current === 1} onClick={() => goTo(current - 1)} aria-label="ໜ້າກ່ອນ" className="lift grid size-11 cursor-pointer place-items-center rounded-full border-2 border-line disabled:opacity-40"><Icon name="back" /></button>
            {pageList(current, pages).map((n, i) =>
              n === "…" ? (
                <span key={`gap${i}`} className="px-1 text-muted">…</span>
              ) : (
                <button key={n} type="button" aria-current={n === current ? "page" : undefined} onClick={() => goTo(n)} className={cx("lift size-11 cursor-pointer rounded-full border-2 font-semibold", n === current ? "border-accent bg-accent text-on-accent" : "border-line")}>{n}</button>
              ),
            )}
            <button type="button" disabled={current === pages} onClick={() => goTo(current + 1)} aria-label="ໜ້າຖັດໄປ" className="lift grid size-11 cursor-pointer place-items-center rounded-full border-2 border-line disabled:opacity-40"><Icon name="chevron" /></button>
          </nav>
        )}
      </main>
    </>
  );
}

/** One category block of the "sections" layout: first PAGE_SIZE designs, then "show more" adds PAGE_SIZE at a time. */
function SectionItems({ group, layout }: { group: Group; layout: Layout }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const rest = group.items.length - shown;
  return (
    <>
      <div className={cx(GRID, "mt-3")}>
        {group.items.slice(0, shown).map((p, i) => <Item key={p.id} p={p} i={i} layout={layout} cat={group.name} />)}
      </div>
      {rest > 0 && (
        <div className="mt-4 flex justify-center">
          <button type="button" onClick={() => setShown((n) => n + PAGE_SIZE)} className="min-h-11 cursor-pointer rounded-full border-2 border-line px-5 text-sm font-semibold">
            ເບິ່ງເພີ່ມອີກ {rest} ແບບ
          </button>
        </div>
      )}
    </>
  );
}

/* ---------------- Category navigation: 4 visual variants ---------------- */

function CategoryNav({ tabs, active, onPick, layout }: { tabs: Group[]; active: number | null; onPick: (id: number | null) => void; layout: Layout }) {
  const thumb = (g: Group, cls: string) => (
    <span className={cx("relative overflow-hidden bg-art", cls)}>
      <ProductImage product={g.items[0]} />
    </span>
  );
  const btn = (g: Group, cls: string, body: React.ReactNode = g.name) => (
    <button key={g.id ?? "all"} type="button" aria-pressed={g.id === active} onClick={() => onPick(g.id)} className={cx("flex-none cursor-pointer whitespace-nowrap", cls)}>
      {body}
    </button>
  );

  if (layout === "grid")
    return (
      <nav aria-label="ໝວດໝູ່" className="sticky top-0 z-10 mt-1.5 border-b border-line bg-bg pt-3.5 pb-3">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4">
          {tabs.map((g) =>
            btn(g, cx("min-h-11 rounded-full border-2 px-4 text-sm font-semibold", g.id === active ? "border-accent bg-accent text-on-accent" : "border-line"), `${g.name} (${g.items.length})`),
          )}
        </div>
      </nav>
    );

  if (layout === "playful")
    return (
      <nav aria-label="ໝວດໝູ່" className="flex justify-center gap-4 overflow-x-auto px-4 pt-5.5 pb-1.5">
        {tabs.map((g) =>
          btn(g, "flex min-w-[72px] flex-col items-center gap-1.5 text-[13px] font-semibold", <>
            {thumb(g, cx("size-[68px] rounded-full border-[3px]", g.id === active ? "border-accent" : "border-transparent"))}
            <span>{g.name}</span>
          </>),
        )}
      </nav>
    );

  if (layout === "market")
    return (
      <nav aria-label="ໝວດໝູ່" className="mx-auto grid max-w-6xl grid-cols-4 gap-2 px-4 pt-3.5 @3xl:grid-cols-8">
        {tabs.map((g) =>
          btn(g, cx("flex flex-col items-center gap-1 rounded-[14px] border-2 px-1 py-2 text-xs font-semibold whitespace-normal", g.id === active ? "border-accent bg-art" : "border-line bg-card"), <>
            {thumb(g, "size-11 rounded-xl")}
            <span>{g.name}</span>
          </>),
        )}
      </nav>
    );

  // editorial / magazine / gallery: underlined text links
  const link = (g: Group) =>
    btn(g, cx("min-h-11 border-b-2 px-0.5 text-[15px]", g.id === active ? "border-accent-text font-bold text-accent-text" : "border-transparent font-medium"));
  return layout === "magazine" ? (
    <nav aria-label="ໝວດໝູ່" className="sticky top-0 z-10 mt-1.5 border-b border-line bg-bg pt-3.5 pb-3">
      <div className="mx-auto flex max-w-6xl gap-5 overflow-x-auto px-4">{tabs.map(link)}</div>
    </nav>
  ) : (
    <nav aria-label="ໝວດໝູ່" className="flex justify-center gap-5.5 overflow-x-auto px-4 pt-6 pb-2">{tabs.map(link)}</nav>
  );
}

/* ---------------- Product card: one variant per layout ---------------- */

function Item({ p, i, layout, cat }: { p: Product; i: number; layout: Layout; cat: string }) {
  const tag = p.tag && <span className="absolute top-2.5 left-2.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-on-accent">{TAG_LABEL[p.tag]}</span>;
  // Equal cards: names take exactly 2 lines of space (clamped), the price is pushed to the bottom (mt-auto),
  // and every card fills its grid row (h-full + flex-col) — so boxes and prices line up across a row.
  const nameHover = "transition-colors group-hover:text-accent-text";
  const name = <div className={cx("mt-0.5 line-clamp-2 min-h-[2.7em] font-head text-[17px] leading-[1.35] font-bold", nameHover)}>{p.name}</div>;
  const price = <div className="mt-auto pt-1.5 font-bold text-accent-text">{kip(p.price)}</div>;
  const card = "group flex h-full flex-col";
  // Boxed cards lift with a soft shadow; open cards (no box) rely on the photo zoom + name color.
  const lift = "lift";
  const open = layout !== "grid" && layout !== "playful" && layout !== "market";
  const art = (cls: string, withTag = true) => (
    // Open layouts (no card box): the picture itself rises on hover. Boxed layouts lift the whole card instead.
    <div className={cx("relative overflow-hidden bg-art", cls, open && "transition-[translate,box-shadow] duration-300 group-hover:shadow-[0_10px_24px_rgba(0,0,0,.12)] motion-safe:group-hover:-translate-y-[3px]")}>
      <ProductImage product={p} />
      {withTag && tag}
      <AvailabilityBadge value={p.availability} className="absolute bottom-2 left-2" />
    </div>
  );

  switch (layout) {
    case "grid":
      return (
        <ProductLink product={p} className={cx(card, lift, "overflow-hidden rounded-shop border border-line bg-card")}>
          {art("aspect-[4/5]")}
          <div className="flex flex-1 flex-col px-3.5 pt-3 pb-3.5">
            <div className="truncate text-xs text-muted">{cat}</div>
            {name}
            {price}
          </div>
        </ProductLink>
      );
    case "editorial":
      return (
        <ProductLink product={p} className={card}>
          {art("aspect-[3/4] rounded-t-full rounded-b-2xl", false)}
          <div className="mt-2.5 text-xs tracking-[.1em] text-muted">{String(i + 1).padStart(2, "0")}</div>
          {name}
          {price}
        </ProductLink>
      );
    case "playful":
      return (
        <ProductLink product={p} className={cx(card, lift, "overflow-hidden rounded-shop border border-line bg-card")}>
          {art("aspect-[4/5]")}
          <div className="flex flex-1 flex-col items-center px-3.5 pt-3 pb-4 text-center">
            {name}
            <span className="mt-auto inline-block rounded-full bg-hero px-3.5 py-1 text-sm font-bold text-on-hero">{kip(p.price)}</span>
          </div>
        </ProductLink>
      );
    case "market":
      return (
        <ProductLink product={p} className="group -mx-2 flex items-center gap-3.5 rounded-xl border-b border-line px-2 py-3 transition-colors hover:bg-card">
          {art("size-[92px] flex-none rounded-[14px]", false)}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="truncate text-xs text-muted">{cat}</div>
            {name}
            {price}
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {p.tag && <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-on-accent">{TAG_LABEL[p.tag]}</span>}
            <Icon name="chevron" className="text-muted transition-transform motion-safe:group-hover:translate-x-1" />
          </div>
        </ProductLink>
      );
    case "gallery":
      return (
        <ProductLink product={p} className={card}>
          {art("aspect-[4/5] rounded-shop", false)}
          <div className={cx("mt-2 line-clamp-2 min-h-[2.7em] text-sm leading-[1.35] font-semibold", nameHover)}>{p.name}</div>
          <div className="text-[13px] text-muted">{kip(p.price)}</div>
        </ProductLink>
      );
    default: // sections, magazine
      return (
        <ProductLink product={p} className={card}>
          {art("aspect-[4/5] rounded-shop")}
          <div className="mt-2 flex justify-between gap-2">
            <span className={cx("line-clamp-2 min-h-[2.7em] font-head text-base leading-[1.35] font-bold", nameHover)}>{p.name}</span>
            <span className="text-sm font-bold whitespace-nowrap text-accent-text">{kip(p.price)}</span>
          </div>
        </ProductLink>
      );
  }
}
