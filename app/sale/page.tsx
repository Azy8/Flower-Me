"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Field, FormError, LoadError } from "@/components/admin/form";
import { Pager } from "@/components/admin/Pager";
import { fmtDay, presetRange, RangePicker, type Range } from "@/components/admin/RangePicker";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { cx, kip } from "@/lib/format";
import { useProductOptions, useSaleMutations, useSales, useSalesSummary, type ProductOption } from "@/lib/query/sales";
import { saleDefaults, SaleSchema, type SaleOutput } from "@/lib/schemas";
import { useDebounced } from "@/lib/use-debounced";

/**
 * Sales log only: record what was sold to see totals and profit. No stock is deducted.
 * Each sale copies the product's name, price and cost at that moment.
 */
export default function SalePage() {
  const [range, setRange] = useState<Range>(() => presetRange("today"));
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());

  const changeRange = (r: Range) => {
    setRange(r);
    setPage(1);
  };

  return (
    <>
      <BackHeader title="ໜ້າຂາຍ" href="/admin" />
      <main className="flex flex-col gap-4 px-4 pt-4 pb-16">
        <SaleForm />

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">ຍອດຂາຍ</h2>
          <RangePicker value={range} onChange={changeRange} />
          <Summary from={range.from} to={range.to} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">ລາຍການຂາຍ</h2>
          <label className="flex h-[50px] items-center gap-2.5 rounded-[14px] border-2 border-adm-line bg-white px-3.5 text-[#6E6268]">
            <Icon name="search" />
            <span className="sr-only">ຄົ້ນຫາຊື່ສິນຄ້າ</span>
            <input
              type="search"
              placeholder="ຄົ້ນຫາຊື່ສິນຄ້າ"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2B2226] outline-none"
            />
          </label>
          <SaleList filters={{ page, from: range.from, to: range.to, q: search || undefined }} setPage={setPage} />
        </section>
      </main>
    </>
  );
}

/* ---------------- Record a sale ---------------- */

function SaleForm() {
  const options = useProductOptions();
  const { add } = useSaleMutations();
  const [saved, setSaved] = useState<string | null>(null);

  const { register, handleSubmit, reset, setValue, getValues, control, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(SaleSchema),
    defaultValues: saleDefaults(),
  });
  const [productId, qty, unitPrice, unitCost] = useWatch({ control, name: ["productId", "qty", "unitPrice", "unitCost"] });

  // Picking a product fills in its name, current price and cost (all still editable, e.g. for a discount).
  const pick = (p: ProductOption | undefined) => {
    setValue("productId", p?.id ?? null);
    setValue("item", p?.name ?? "", { shouldValidate: !!p });
    setValue("unitPrice", p ? String(p.price) : "");
    setValue("unitCost", p?.cost == null ? "" : String(p.cost));
  };

  const onSubmit = async (data: SaleOutput) => {
    try {
      await add.mutateAsync(data);
      setSaved(`${data.item} × ${data.qty}`);
      // Keep the date: several sales of the same (possibly past) day are usually entered in a row.
      reset({ ...saleDefaults(), soldOn: getValues("soldOn") });
    } catch {
      // shown by <FormError error={add.error} />
    }
  };

  const n = (s: string) => (/^\d+$/.test(s) ? Number(s) : null);
  const total = (n(qty) ?? 0) * (n(unitPrice) ?? 0);
  const profit = n(unitCost) == null ? null : total - (n(qty) ?? 0) * n(unitCost)!;
  const digits = { setValueAs: (v: string) => v.replace(/\D/g, "") };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="panel" onChange={() => setSaved(null)}>
      <h2 className="text-lg font-bold">ບັນທຶກການຂາຍ</h2>

      <Field label="ສິນຄ້າ" hint={options.isError ? "ໂຫຼດລາຍການສິນຄ້າບໍ່ສຳເລັດ ພິມຊື່ເອງໄດ້" : undefined}>
        <select
          className="field"
          value={productId ?? ""}
          disabled={options.isPending}
          onChange={(e) => pick(options.data?.find((p) => p.id === Number(e.target.value)))}
        >
          <option value="">— ພິມຊື່ເອງ (ສັ່ງພິເສດ) —</option>
          {options.data?.map((p) => (
            <option key={p.id} value={p.id}>{p.name} · {kip(p.price)}</option>
          ))}
        </select>
      </Field>

      {productId == null && (
        <Field label="ຊື່ສິນຄ້າ" error={errors.item?.message}>
          <input placeholder="ເຊັ່ນ ຊໍ່ດອກໄມ້ສັ່ງພິເສດ" className="field" aria-invalid={!!errors.item} {...register("item")} />
        </Field>
      )}

      <div className="flex gap-2.5">
        <div className="w-24 flex-none">
          <Field label="ຈຳນວນ" error={errors.qty?.message}>
            <input inputMode="numeric" className="field" aria-invalid={!!errors.qty} {...register("qty", digits)} />
          </Field>
        </div>
        <div className="min-w-0 flex-1">
          <Field label="ລາຄາຂາຍ/ອັນ (₭)" error={errors.unitPrice?.message}>
            <input inputMode="numeric" placeholder="750000" className="field" aria-invalid={!!errors.unitPrice} {...register("unitPrice", digits)} />
          </Field>
        </div>
      </div>

      <div className="flex gap-2.5">
        <div className="min-w-0 flex-1">
          <Field label="ຕົ້ນທຶນ/ອັນ (₭)" error={errors.unitCost?.message}>
            <input inputMode="numeric" placeholder="ບໍ່ບັງຄັບ" className="field" aria-invalid={!!errors.unitCost} {...register("unitCost", digits)} />
          </Field>
        </div>
        <div className="min-w-0 flex-1">
          <Field label="ວັນທີຂາຍ" error={errors.soldOn?.message}>
            <input type="date" className="field" aria-invalid={!!errors.soldOn} {...register("soldOn")} />
          </Field>
        </div>
      </div>

      <Field label="ໝາຍເຫດ · ບໍ່ບັງຄັບ" error={errors.note?.message}>
        <input placeholder="ເຊັ່ນ ຊື່ລູກຄ້າ, ສົ່ງເຖິງບ້ານ" className="field" {...register("note")} />
      </Field>

      <div className="flex items-baseline justify-between rounded-xl bg-adm-soft px-3.5 py-2.5">
        <span className="font-semibold">ລວມ</span>
        <span className="text-right">
          <span className="text-xl font-bold text-adm-ink">{kip(total)}</span>
          {profit != null && <span className={cx("block text-xs font-semibold", profit < 0 ? "text-[#B42318]" : "text-[#1E7B4A]")}>ກຳໄລ {kip(profit)}</span>}
        </span>
      </div>

      <FormError error={add.error} />
      {saved && (
        <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-[#1E7B4A]">
          <Icon name="check" size={18} /> ບັນທຶກແລ້ວ: {saved}
        </p>
      )}
      <button disabled={isSubmitting} className="btn-primary text-[17px]">
        <Icon name="plus" />
        {isSubmitting ? "ກຳລັງບັນທຶກ…" : "ບັນທຶກການຂາຍ"}
      </button>
    </form>
  );
}

/* ---------------- Totals ---------------- */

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
          ມີ {d.noCost} ບິນທີ່ບໍ່ໄດ້ໃສ່ຕົ້ນທຶນ ກຳໄລຈຶ່ງອາດສູງກວ່າຄວາມຈິງ · ໃສ່ລາຄາຕົ້ນທຶນໃນສິນຄ້າ ເພື່ອໃຫ້ຄິດໄລ່ອັດຕະໂນມັດ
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

/* ---------------- Sales list ---------------- */

function SaleList({ filters, setPage }: { filters: Parameters<typeof useSales>[0]; setPage: (p: number) => void }) {
  const sales = useSales(filters);
  const { remove } = useSaleMutations();
  const [deleting, setDeleting] = useState<{ id: number; label: string } | null>(null);

  if (sales.isPending) return <Loading />;
  if (sales.isError) return <LoadError onRetry={() => sales.refetch()} />;

  return (
    <>
      <ul className={cx("overflow-hidden rounded-2xl border border-adm-line bg-white transition-opacity", sales.isPlaceholderData && "opacity-50")}>
        {sales.data.items.map((s) => {
          const total = s.qty * s.unitPrice;
          return (
            <li key={s.id} className="flex items-start gap-3 border-b border-adm-line px-3.5 py-3 last:border-0">
              <div className="min-w-0 flex-1">
                <div className="font-bold">{s.item}</div>
                <div className="text-xs text-[#6E6268]">
                  {fmtDay(s.soldOn)} · {s.qty} × {kip(s.unitPrice)}
                  {s.unitCost != null && <> · ກຳໄລ {kip(total - s.qty * s.unitCost)}</>}
                </div>
                {s.note && <div className="mt-0.5 text-xs text-[#6E6268] italic">{s.note}</div>}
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
        {!sales.data.items.length && <li className="py-10 text-center text-[#6E6268]">ບໍ່ມີການຂາຍໃນຊ່ວງນີ້</li>}
      </ul>
      <Pager page={sales.data.page} pages={sales.data.pages} setPage={setPage} />
      <FormError error={remove.error} />

      {deleting && (
        <ConfirmDialog
          title="ລຶບການຂາຍນີ້?"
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
