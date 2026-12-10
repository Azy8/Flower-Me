"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Field, FormError, LoadError } from "@/components/admin/form";
import { Pager } from "@/components/admin/Pager";
import { fmtDay, presetRange, RangePicker, type Range } from "@/components/admin/RangePicker";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { AvailabilityBadge } from "@/components/store/AvailabilityBadge";
import { ProductImage } from "@/components/store/ProductImage";
import { errorMessage } from "@/lib/api";
import { AVAILABILITY_LABEL, cx, kip } from "@/lib/format";
import { useCategories } from "@/lib/query/products";
import { useProductOptions, useSaleMutations, useSales, useSalesSummary, type ProductOption } from "@/lib/query/sales";
import { CheckoutSchema, CustomItemSchema, todayIso, type CartLineValue, type CustomItemOutput } from "@/lib/schemas";
import type { Availability } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";

/**
 * Point of sale: tap product photos to fill a cart, then save the cart as one bill.
 * Sales log only: no stock is deducted. Each line copies the product's name, price and cost at that moment.
 */
type Tab = "pos" | "report";
/**
 * Cart line. Product lines also carry the product's ອໍເດີ / ພ້ອມສົ່ງ status:
 * `was` = status when added, `availability` = what the owner picked in the cart (saved with the sale).
 */
type Line = CartLineValue & { key: string; was?: Availability | null; availability?: Availability | null };

export default function SalePage() {
  const [tab, setTab] = useState<Tab>("pos");
  // The cart lives here so it survives switching to the report tab and back.
  const [cart, setCart] = useState<Line[]>([]);

  return (
    <>
      <BackHeader title="ໜ້າຂາຍ" href="/admin" />
      <div role="tablist" aria-label="ໜ້າຂາຍ" className="sticky top-[65px] z-10 flex border-b border-adm-line bg-white">
        {([["pos", "ຂາຍ"], ["report", "ຍອດຂາຍ"]] as const).map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cx("min-h-12 flex-1 cursor-pointer border-b-[3px] text-[15px]", tab === t ? "border-adm font-bold text-adm" : "border-transparent font-medium text-[#6E6268]")}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "pos" ? <Pos cart={cart} setCart={setCart} /> : <Report />}
    </>
  );
}

/* ---------------- POS: product grid + cart ---------------- */

function Pos({ cart, setCart }: { cart: Line[]; setCart: (f: (c: Line[]) => Line[]) => void }) {
  const options = useProductOptions();
  const categories = useCategories();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [custom, setCustom] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const search = useDebounced(q.trim().toLowerCase(), 150);
  const products = useMemo(
    () => (options.data ?? []).filter((p) => (cat === "all" || p.categoryId === cat) && (!search || p.name.toLowerCase().includes(search))),
    [options.data, cat, search],
  );
  const inCart = (id: number) => cart.find((l) => l.productId === id)?.qty ?? 0;

  const add = (p: ProductOption) => {
    setDone(null);
    setCart((c) =>
      c.some((l) => l.productId === p.id)
        ? c.map((l) => (l.productId === p.id ? { ...l, qty: Math.min(9999, l.qty + 1) } : l))
        : [...c, { key: `p${p.id}`, productId: p.id, item: p.name, qty: 1, unitPrice: p.price, unitCost: p.cost, was: p.availability, availability: p.availability }],
    );
  };
  const addCustom = (d: CustomItemOutput) => {
    setDone(null);
    setCart((c) => [...c, { key: `c${Date.now()}`, productId: null, item: d.item, qty: 1, unitPrice: d.unitPrice, unitCost: d.unitCost }]);
    setCustom(false);
  };

  const count = cart.reduce((s, l) => s + l.qty, 0);
  const total = cart.reduce((s, l) => s + l.qty * l.unitPrice, 0);

  return (
    <main className="flex flex-col gap-3 px-4 pt-3 pb-32">
      {done && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-[#E3F4EA] px-3.5 py-2.5 text-sm font-semibold text-[#14633A]">
          <Icon name="check" size={18} /> ບັນທຶກການຂາຍແລ້ວ {done}
        </p>
      )}

      <label className="flex h-[50px] items-center gap-2.5 rounded-[14px] border-2 border-adm-line bg-white px-3.5 text-[#6E6268]">
        <Icon name="search" />
        <span className="sr-only">ຄົ້ນຫາສິນຄ້າ</span>
        <input type="search" placeholder="ຄົ້ນຫາສິນຄ້າ" value={q} onChange={(e) => setQ(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2B2226] outline-none" />
      </label>

      {!!categories.data?.length && (
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {[{ id: "all" as const, name: "ທັງໝົດ" }, ...categories.data].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cx("min-h-10 flex-none cursor-pointer rounded-full border-2 px-4 text-sm font-bold whitespace-nowrap", cat === c.id ? "border-adm bg-adm text-white" : "border-adm-line bg-white")}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {custom && <CustomItemForm onAdd={addCustom} onCancel={() => setCustom(false)} />}

      {options.isPending ? (
        <Loading />
      ) : options.isError ? (
        <LoadError onRetry={() => options.refetch()} />
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <li>
            <button
              type="button"
              onClick={() => setCustom(true)}
              className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-adm/50 bg-adm-soft p-2 text-center text-sm font-bold text-adm"
            >
              <Icon name="plus" size={26} />
              ສິນຄ້າພິເສດ
            </button>
          </li>
          {products.map((p) => {
            const n = inCart(p.id);
            return (
              <li key={p.id} className={cx("overflow-hidden rounded-2xl border-2 bg-white", n ? "border-adm" : "border-adm-line")}>
                <button
                  type="button"
                  onClick={() => add(p)}
                  aria-label={`ເພີ່ມ ${p.name} ${kip(p.price)}${n ? ` (ໃນຕະກ້າ ${n})` : ""}`}
                  className={cx("group flex w-full cursor-pointer flex-col text-left transition-transform active:scale-[0.97]", !p.visible && "opacity-70")}
                >
                  <span className="relative block aspect-square w-full bg-[#F4EEF0]">
                    <ProductImage product={p} />
                    {n > 0 && <span className="absolute top-1.5 right-1.5 grid min-w-7 place-items-center rounded-full bg-adm px-1.5 py-0.5 text-sm font-bold text-white shadow">{n}</span>}
                    {!p.visible && <span className="absolute top-1.5 left-1.5 rounded-full bg-black/60 px-2 text-[10px] text-white">ເຊື່ອງ</span>}
                    <AvailabilityBadge value={p.availability} className="absolute bottom-1.5 left-1.5 px-2 text-[10px]" />
                  </span>
                  <span className="flex flex-col px-2 pt-1.5 pb-2">
                    <span className="line-clamp-2 min-h-[2.5em] text-[13px] leading-tight font-semibold">{p.name}</span>
                    <span className="mt-0.5 text-[13px] font-bold text-adm-ink">{kip(p.price)}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {!products.length && <li className="col-span-2 self-center text-center text-sm text-[#6E6268] sm:col-span-3">{options.data.length ? "ບໍ່ພົບສິນຄ້າ" : "ຍັງບໍ່ມີສິນຄ້າ ໃຊ້ “ສິນຄ້າພິເສດ” ໄດ້"}</li>}
        </ul>
      )}

      {/* Cart bar: fixed at the bottom, aligned with the admin column. */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20">
          <div className="mx-auto max-w-3xl border-t border-adm-line bg-white px-4 pt-3 pb-5">
            <button type="button" onClick={() => setSheet(true)} className="btn-primary w-full justify-between rounded-2xl px-5 text-[17px]">
              <span className="flex items-center gap-2">
                <Icon name="cart" />
                ຕະກ້າ {count} ອັນ
              </span>
              <span>{kip(total)} ›</span>
            </button>
          </div>
        </div>
      )}

      {sheet && (
        <CartSheet
          cart={cart}
          setCart={setCart}
          onClose={() => setSheet(false)}
          onSaved={(summary) => {
            setCart(() => []);
            setSheet(false);
            setDone(summary);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </main>
  );
}

/** Hand-typed item (custom bouquet, delivery fee…). */
function CustomItemForm({ onAdd, onCancel }: { onAdd: (d: CustomItemOutput) => void; onCancel: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(CustomItemSchema),
    defaultValues: { item: "", unitPrice: "", unitCost: "" },
  });
  const digits = { setValueAs: (v: string) => v.replace(/\D/g, "") };
  return (
    <form onSubmit={handleSubmit(onAdd)} noValidate className="panel border-2 border-adm">
      <h2 className="font-bold">ເພີ່ມສິນຄ້າພິເສດ</h2>
      <Field label="ຊື່ສິນຄ້າ" error={errors.item?.message}>
        <input autoFocus placeholder="ເຊັ່ນ ຊໍ່ສັ່ງພິເສດ, ຄ່າສົ່ງ" className="field" aria-invalid={!!errors.item} {...register("item")} />
      </Field>
      <div className="flex gap-2.5">
        <div className="min-w-0 flex-1">
          <Field label="ລາຄາຂາຍ (₭)" error={errors.unitPrice?.message}>
            <input inputMode="numeric" placeholder="500000" className="field" aria-invalid={!!errors.unitPrice} {...register("unitPrice", digits)} />
          </Field>
        </div>
        <div className="min-w-0 flex-1">
          <Field label="ຕົ້ນທຶນ (₭)" error={errors.unitCost?.message}>
            <input inputMode="numeric" placeholder="ບໍ່ບັງຄັບ" className="field" aria-invalid={!!errors.unitCost} {...register("unitCost", digits)} />
          </Field>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
        <button className="btn-primary flex-1 rounded-xl"><Icon name="plus" />ໃສ່ຕະກ້າ</button>
      </div>
    </form>
  );
}

/* ---------------- Cart sheet: review, edit, save ---------------- */

function CartSheet({ cart, setCart, onClose, onSaved }: { cart: Line[]; setCart: (f: (c: Line[]) => Line[]) => void; onClose: () => void; onSaved: (summary: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { checkout } = useSaleMutations();
  const [soldOn, setSoldOn] = useState(todayIso);
  const [note, setNote] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  // Removing the last line closes the sheet.
  useEffect(() => {
    if (!cart.length) ref.current?.close();
  }, [cart.length]);

  const update = (key: string, patch: Partial<Line>) => setCart((c) => c.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const remove = (key: string) => setCart((c) => c.filter((l) => l.key !== key));

  const total = cart.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const known = cart.every((l) => l.unitCost != null);
  const profit = total - cart.reduce((s, l) => s + l.qty * (l.unitCost ?? 0), 0);

  const save = () => {
    setInvalid(null);
    const parsed = CheckoutSchema.safeParse({ lines: cart, soldOn, note }); // zod drops the UI-only `key`
    if (!parsed.success) return setInvalid(parsed.error.issues[0]?.message ?? "ກະລຸນາກວດສອບຂໍ້ມູນ");
    const status = cart.flatMap((l) => (l.productId != null && l.availability !== undefined && l.availability !== l.was ? [{ id: l.productId, availability: l.availability }] : []));
    checkout.mutate({ ...parsed.data, status }, { onSuccess: () => onSaved(`${cart.reduce((s, l) => s + l.qty, 0)} ອັນ · ${kip(total)}`) });
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="cart-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && !checkout.isPending && ref.current?.close()}
      onCancel={(e) => checkout.isPending && e.preventDefault()}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] open:flex w-full max-w-3xl flex-col rounded-t-[22px] border-0 bg-white p-0 text-[#2B2226] shadow-2xl backdrop:bg-black/45 open:animate-card-pop"
    >
      <div className="flex items-center justify-between border-b border-adm-line px-4 py-3">
        <h2 id="cart-title" className="text-lg font-bold">ຕະກ້າ</h2>
        <button type="button" aria-label="ປິດ" onClick={() => ref.current?.close()} className="grid size-11 cursor-pointer place-items-center rounded-full"><Icon name="close" /></button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        <ul className="flex flex-col divide-y divide-adm-line">
          {cart.map((l) => (
            <li key={l.key} className="flex flex-col gap-2 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold">{l.item}</div>
                <button type="button" aria-label={`ເອົາ ${l.item} ອອກ`} onClick={() => remove(l.key)} className="-mt-2 -mr-2 grid size-10 flex-none cursor-pointer place-items-center rounded-full text-[#B42318]"><Icon name="trash" size={18} /></button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl border-2 border-adm-line">
                  <button type="button" aria-label="ລົດຈຳນວນ" disabled={l.qty <= 1} onClick={() => update(l.key, { qty: l.qty - 1 })} className="grid size-10 cursor-pointer place-items-center text-xl font-bold disabled:opacity-30">−</button>
                  <span aria-live="polite" className="min-w-8 text-center font-bold">{l.qty}</span>
                  <button type="button" aria-label="ເພີ່ມຈຳນວນ" disabled={l.qty >= 9999} onClick={() => update(l.key, { qty: l.qty + 1 })} className="grid size-10 cursor-pointer place-items-center text-xl font-bold disabled:opacity-30">+</button>
                </div>
                <span className="text-[#6E6268]">×</span>
                <label className="min-w-0 flex-1">
                  <span className="sr-only">ລາຄາຕໍ່ອັນ {l.item}</span>
                  {/* Editable for a discount; digits only. */}
                  <input inputMode="numeric" className="field min-h-11 text-right" value={String(l.unitPrice)} onChange={(e) => update(l.key, { unitPrice: Number(e.target.value.replace(/\D/g, "").slice(0, 10) || 0) })} />
                </label>
              </div>
              {l.productId != null && <StatusPicker line={l} onChange={(availability) => update(l.key, { availability })} />}
              <div className="flex justify-between text-xs text-[#6E6268]">
                <span>{l.unitCost == null ? "ບໍ່ມີຕົ້ນທຶນ" : `ທຶນ ${kip(l.unitCost)}/ອັນ`}</span>
                <span className="text-sm font-bold text-[#2B2226]">{kip(l.qty * l.unitPrice)}</span>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex gap-2.5">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="label">ວັນທີຂາຍ</span>
            <input type="date" className="field" value={soldOn} max={todayIso()} onChange={(e) => e.target.value && setSoldOn(e.target.value)} />
          </label>
          <label className="flex min-w-0 flex-[1.4] flex-col gap-1.5">
            <span className="label">ໝາຍເຫດ · ບໍ່ບັງຄັບ</span>
            <input maxLength={300} placeholder="ເຊັ່ນ ຊື່ລູກຄ້າ" className="field" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-adm-line px-4 pt-3 pb-5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">ລວມທັງໝົດ</span>
          <span className="text-right">
            <span className="text-2xl font-bold text-adm-ink">{kip(total)}</span>
            <span className={cx("block text-xs font-semibold", profit < 0 ? "text-[#B42318]" : "text-[#1E7B4A]")}>
              ກຳໄລ {kip(profit)}{!known && " (ບາງລາຍການບໍ່ມີຕົ້ນທຶນ)"}
            </span>
          </span>
        </div>
        {(invalid || checkout.error) && <p role="alert" className="text-sm text-[#B42318]">{invalid ?? errorMessage(checkout.error)}</p>}
        <button type="button" onClick={save} disabled={checkout.isPending} className="btn-primary text-[17px]">
          <Icon name="check" />
          {checkout.isPending ? "ກຳລັງບັນທຶກ…" : "ບັນທຶກການຂາຍ"}
        </button>
      </div>
    </dialog>
  );
}

/**
 * ອໍເດີ / ພ້ອມສົ່ງ for a cart line. Saved to the product (storefront badge) when the sale is saved.
 * Tapping the active one clears it (no badge on the storefront).
 */
function StatusPicker({ line: l, onChange }: { line: Line; onChange: (v: Availability | null) => void }) {
  const opts: [Availability, string][] = [["ORDER", "border-[#E0961F] bg-[#E0961F] text-white"], ["READY", "border-[#1E9E5A] bg-[#1E9E5A] text-white"]];
  const changed = l.availability !== l.was;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[#6E6268]">ສະຖານະ</span>
      <div role="group" aria-label={`ສະຖານະ ${l.item}`} className="flex flex-1 gap-1.5">
        {opts.map(([v, on]) => {
          const active = l.availability === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? null : v)}
              className={cx("min-h-9 flex-1 cursor-pointer rounded-lg border-2 text-xs font-bold", active ? on : "border-adm-line bg-white text-[#6E6268]")}
            >
              {AVAILABILITY_LABEL[v]}
            </button>
          );
        })}
      </div>
      {changed && <span className="text-[11px] font-semibold whitespace-nowrap text-adm">ຈະອັບເດດ</span>}
    </div>
  );
}

/* ---------------- Report tab: totals + sales list ---------------- */

function Report() {
  const [range, setRange] = useState<Range>(() => presetRange("today"));
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());

  return (
    <main className="flex flex-col gap-4 px-4 pt-4 pb-16">
      <section className="flex flex-col gap-3">
        <RangePicker value={range} onChange={(r) => (setRange(r), setPage(1))} />
        <Summary from={range.from} to={range.to} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">ລາຍການຂາຍ</h2>
        <label className="flex h-[50px] items-center gap-2.5 rounded-[14px] border-2 border-adm-line bg-white px-3.5 text-[#6E6268]">
          <Icon name="search" />
          <span className="sr-only">ຄົ້ນຫາຊື່ສິນຄ້າ</span>
          <input type="search" placeholder="ຄົ້ນຫາຊື່ສິນຄ້າ" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2B2226] outline-none" />
        </label>
        <SaleList filters={{ page, from: range.from, to: range.to, q: search || undefined }} setPage={setPage} />
      </section>
    </main>
  );
}

function Summary({ from, to }: { from: string; to: string }) {
  const s = useSalesSummary(from, to);
  if (s.isPending) return <div className="skeleton h-40 rounded-2xl" />;
  if (s.isError) return <LoadError onRetry={() => s.refetch()} />;

  const d = s.data;
  const profit = d.revenue - d.cost;
  return (
    <div className={cx("flex flex-col gap-2 transition-opacity", s.isPlaceholderData && "opacity-50")}>
      <div className="grid grid-cols-2 gap-2">
        <Tile label="ຍອດຂາຍ" value={kip(d.revenue)} sub={`${d.count} ບິນ · ${d.qty} ອັນ`} strong />
        <Tile label="ກຳໄລ (ຍອດຂາຍ − ຕົ້ນທຶນ)" value={kip(profit)} tone={profit < 0 ? "bad" : "good"} />
        <Tile label="ຕົ້ນທຶນສິນຄ້າທີ່ຂາຍ" value={kip(d.cost)} />
        <Tile label="ຈ່າຍຊື້ອຸປະກອນ" value={kip(d.purchases)} sub="ຈາກແຖບ “ຕົ້ນທຶນ”" />
      </div>
      {d.noCost > 0 && (
        <p className="rounded-xl bg-[#FFF4E5] px-3 py-2 text-xs text-[#7A4B00]">
          ມີ {d.noCost} ລາຍການທີ່ບໍ່ໄດ້ໃສ່ຕົ້ນທຶນ ກຳໄລຈຶ່ງອາດສູງກວ່າຄວາມຈິງ · ໃສ່ລາຄາຕົ້ນທຶນໃນສິນຄ້າ ເພື່ອໃຫ້ຄິດໄລ່ອັດຕະໂນມັດ
        </p>
      )}
    </div>
  );
}

function Tile({ label, value, sub, strong, tone }: { label: string; value: string; sub?: string; strong?: boolean; tone?: "good" | "bad" }) {
  return (
    <div className={cx("rounded-2xl border p-3", strong ? "border-adm bg-adm text-white" : "border-adm-line bg-white")}>
      <div className={cx("text-xs", strong ? "text-white/85" : "text-[#6E6268]")}>{label}</div>
      <div className={cx("mt-0.5 text-lg leading-tight font-bold", tone === "good" && "text-[#1E7B4A]", tone === "bad" && "text-[#B42318]")}>{value}</div>
      {sub && <div className={cx("mt-0.5 text-[11px]", strong ? "text-white/85" : "text-[#6E6268]")}>{sub}</div>}
    </div>
  );
}

function SaleList({ filters, setPage }: { filters: Parameters<typeof useSales>[0]; setPage: (p: number) => void }) {
  const sales = useSales(filters);
  const { remove } = useSaleMutations();
  const [deleting, setDeleting] = useState<{ id: number; label: string } | null>(null);

  if (sales.isPending) return <Loading />;
  if (sales.isError) return <LoadError onRetry={() => sales.refetch()} />;

  const items = sales.data.items;
  return (
    <>
      <ul className={cx("overflow-hidden rounded-2xl border border-adm-line bg-white transition-opacity", sales.isPlaceholderData && "opacity-50")}>
        {items.map((s, i) => {
          const total = s.qty * s.unitPrice;
          // Lines of the same bill are adjacent (same date, consecutive ids): only the first gets a top border.
          const sameBill = i > 0 && s.bill != null && items[i - 1].bill === s.bill;
          return (
            <li key={s.id} className={cx("flex items-start gap-3 px-3.5 py-3", i > 0 && (sameBill ? "-mt-2 border-l-4 border-l-adm-soft" : "border-t border-adm-line"))}>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{s.item}</div>
                <div className="text-xs text-[#6E6268]">
                  {fmtDay(s.soldOn)} · {s.qty} × {kip(s.unitPrice)}
                  {s.unitCost != null && <> · ກຳໄລ {kip(total - s.qty * s.unitCost)}</>}
                </div>
                {s.note && !sameBill && <div className="mt-0.5 text-xs text-[#6E6268] italic">{s.note}</div>}
              </div>
              <div className="font-bold whitespace-nowrap">{kip(total)}</div>
              <button
                type="button"
                aria-label={`ລຶບການຂາຍ ${s.item}`}
                onClick={() => setDeleting({ id: s.id, label: `${s.item} × ${s.qty} (${kip(total)})` })}
                className="-mt-2 -mr-2 grid size-11 flex-none cursor-pointer place-items-center rounded-full text-[#B42318]"
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          );
        })}
        {!items.length && <li className="py-10 text-center text-[#6E6268]">ບໍ່ມີການຂາຍໃນຊ່ວງນີ້</li>}
      </ul>
      <Pager page={sales.data.page} pages={sales.data.pages} setPage={setPage} />
      <FormError error={remove.error} />

      {deleting && (
        <ConfirmDialog
          title="ລຶບລາຍການຂາຍນີ້?"
          confirmLabel="ລຶບ"
          tone="danger"
          busy={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
        >
          {deleting.label}
        </ConfirmDialog>
      )}
    </>
  );
}
