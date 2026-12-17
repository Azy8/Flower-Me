"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DateInput } from "@/components/admin/DateInput";
import { Field, FormError, LoadError } from "@/components/admin/form";
import { NumberInput } from "@/components/admin/NumberInput";
import { Pager } from "@/components/admin/Pager";
import { ReceiptPicker } from "@/components/admin/ReceiptPicker";
import { fmtDay, presetRange, RangePicker, type Range } from "@/components/admin/RangePicker";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { cx, kip, PURCHASE_KIND_LABEL } from "@/lib/format";
import { perUnit, usePurchaseMutations, usePurchases, usePurchaseTotal } from "@/lib/query/sales";
import { purchaseDefaults, PurchaseSchema, todayIso, type PurchaseOutput } from "@/lib/schemas";
import type { Purchase, PurchaseKind } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";

/**
 * Material purchase history (flowers, paper, ribbon…): what was bought, how many, for how much,
 * and what one unit costs. History only: nothing is deducted from stock. The owner uses it to
 * work out each product's cost price, then types that into the product form.
 */
export default function CostsPage() {
  const [range, setRange] = useState<Range>(() => presetRange("month"));
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState<PurchaseKind | "none" | "all">("all");
  const [editing, setEditing] = useState<Purchase | null>(null);
  const search = useDebounced(q.trim()) || undefined;

  const filters = { from: range.from, to: range.to, q: search, kind: kind === "all" ? undefined : kind };
  const purchases = usePurchases({ ...filters, page });
  const total = usePurchaseTotal(filters);

  return (
    <main className="flex flex-col gap-4 px-4 pt-4 pb-16">
      <div>
        <h1 className="text-[22px] font-bold">ຕົ້ນທຶນ · ຊື້ອຸປະກອນ</h1>
        <p className="mt-0.5 text-[13px] text-[#6E6268]">ບັນທຶກວ່າຊື້ຫຍັງມາ ຈຳນວນເທົ່າໃດ ລາຄາເທົ່າໃດ ລະບົບຈະຄິດໃຫ້ວ່າຕົກອັນລະເທົ່າໃດ</p>
      </div>

      {/* key: switching between "add" and a different row to edit = fresh form with its own defaults */}
      <PurchaseForm key={editing?.id ?? "new"} purchase={editing ?? undefined} onDone={() => setEditing(null)} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">ປະຫວັດການຊື້</h2>
        <RangePicker value={range} onChange={(r) => (setRange(r), setPage(1))} presets={["month", "lastMonth"]} />
        <label className="flex h-[50px] items-center gap-2.5 rounded-[14px] border-2 border-adm-line bg-white px-3.5 text-[#6E6268]">
          <Icon name="search" />
          <span className="sr-only">ຄົ້ນຫາຊື່ອຸປະກອນ</span>
          <input
            type="search"
            placeholder="ຄົ້ນຫາ ເຊັ່ນ ກຸຫຼາບ (ເບິ່ງລາຄາແຕ່ລະຄັ້ງ)"
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(1))}
            className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2B2226] outline-none"
          />
        </label>

        {/* Type filter: the total below follows it. */}
        <div role="group" aria-label="ປະເພດ" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
          {([["all", "ທັງໝົດ"], ...Object.entries(PURCHASE_KIND_LABEL), ["none", "ບໍ່ລະບຸ"]] as [typeof kind, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => (setKind(k), setPage(1))}
              className={cx("min-h-10 flex-none cursor-pointer rounded-full border-2 px-3.5 text-sm font-semibold whitespace-nowrap", kind === k ? "border-adm bg-adm text-white" : "border-adm-line bg-white text-[#2B2226]")}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-baseline justify-between rounded-2xl border border-adm bg-adm px-3.5 py-3 text-white">
          <span className="text-sm text-white/85">ລວມຈ່າຍ{kind !== "all" ? ` · ${kind === "none" ? "ບໍ່ລະບຸ" : PURCHASE_KIND_LABEL[kind]}` : ""}{search ? ` “${search}”` : ""}</span>
          <span className="text-xl font-bold">{total.data === undefined ? "…" : kip(total.data)}</span>
        </div>

        {purchases.isPending ? (
          <Loading />
        ) : purchases.isError ? (
          <LoadError onRetry={() => purchases.refetch()} />
        ) : (
          <>
            <PurchaseList items={purchases.data.items} dim={purchases.isPlaceholderData} editingId={editing?.id} onEdit={(p) => (setEditing(p), window.scrollTo({ top: 0, behavior: "smooth" }))} />
            <Pager page={purchases.data.page} pages={purchases.data.pages} setPage={setPage} />
          </>
        )}
      </section>
    </main>
  );
}

/* ---------------- Add / edit ---------------- */

function PurchaseForm({ purchase, onDone }: { purchase?: Purchase; onDone: () => void }) {
  const { save } = usePurchaseMutations();
  const { register, handleSubmit, reset, getValues, control, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(PurchaseSchema),
    defaultValues: purchaseDefaults(purchase),
  });
  const [qty, total, unit] = useWatch({ control, name: ["qty", "total", "unit"] });
  // Preview links for the photos (signed, private): from the loaded purchase + every new upload.
  const [urls, setUrls] = useState<Record<string, string>>(purchase?.imageUrls ?? {});

  const onSubmit = async (data: PurchaseOutput) => {
    try {
      await save.mutateAsync({ id: purchase?.id, data, before: purchase?.images });
      if (purchase) onDone();
      else reset({ ...purchaseDefaults(), boughtOn: getValues("boughtOn") }); // keep the date for the next line of the same receipt
    } catch {
      // shown by <FormError error={save.error} />
    }
  };

  // Live "price per unit" while typing.
  const q = Number(qty);
  const t = /^\d+$/.test(total) ? Number(total) : NaN;
  const each = q > 0 && Number.isFinite(t) ? perUnit(t, q) : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={cx("panel", purchase && "border-2 border-adm")}>
      <h2 className="text-lg font-bold">{purchase ? "ແກ້ໄຂການຊື້" : "ເພີ່ມການຊື້ອຸປະກອນ"}</h2>

      <Field label="ຊື່ອຸປະກອນ" error={errors.item?.message}>
        <input placeholder="ເຊັ່ນ ດອກກຸຫຼາບແດງ, ເຈ້ຍຫໍ່, ໂບ" className="field" aria-invalid={!!errors.item} {...register("item")} />
      </Field>

      <Controller
        control={control}
        name="kind"
        render={({ field }) => (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="label mb-1.5">ປະເພດ · ບໍ່ບັງຄັບ</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(PURCHASE_KIND_LABEL) as [PurchaseKind, string][]).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={field.value === k}
                  // tap again to clear
                  onClick={() => field.onChange(field.value === k ? null : k)}
                  className={cx("min-h-10 cursor-pointer rounded-full border-2 px-3.5 text-sm font-semibold", field.value === k ? "border-adm bg-adm text-white" : "border-adm-line bg-white text-[#2B2226]")}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      />

      <div className="flex gap-2.5">
        <div className="min-w-0 flex-1">
          <Field label="ຈຳນວນ" error={errors.qty?.message}>
            <Controller control={control} name="qty" render={({ field }) => <NumberInput decimal maxDigits={7} placeholder="ເຊັ່ນ 50" className="field" aria-invalid={!!errors.qty} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />} />
          </Field>
        </div>
        <div className="w-28 flex-none">
          <Field label="ໜ່ວຍ" error={errors.unit?.message}>
            <input placeholder="ດອກ" className="field" list="purchase-units" {...register("unit")} />
          </Field>
        </div>
      </div>
      <datalist id="purchase-units">
        {["ດອກ", "ກ້ານ", "ມັດ", "ແຜ່ນ", "ມ້ວນ", "ແມັດ", "ອັນ", "ກິໂລ"].map((u) => <option key={u} value={u} />)}
      </datalist>

      <div className="flex gap-2.5">
        <div className="min-w-0 flex-1">
          <Field label="ລາຄາລວມທີ່ຈ່າຍ (₭)" error={errors.total?.message}>
            <Controller control={control} name="total" render={({ field }) => <NumberInput placeholder="ເຊັ່ນ 250,000" className="field" aria-invalid={!!errors.total} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />} />
          </Field>
        </div>
        <div className="min-w-0 flex-1">
          <Field label="ວັນທີຊື້" error={errors.boughtOn?.message}>
            <Controller control={control} name="boughtOn" render={({ field }) => <DateInput value={field.value ?? ""} max={todayIso()} invalid={!!errors.boughtOn} onChange={(v) => v && field.onChange(v)} />} />
          </Field>
        </div>
      </div>

      <Field label="ໝາຍເຫດ · ບໍ່ບັງຄັບ" error={errors.note?.message}>
        <input placeholder="ເຊັ່ນ ຊື້ຈາກຕະຫຼາດເຊົ້າ" className="field" {...register("note")} />
      </Field>

      <Controller
        control={control}
        name="images"
        render={({ field }) => (
          <ReceiptPicker
            names={field.value}
            urls={urls}
            onChange={(names, added) => {
              if (added) setUrls((u) => ({ ...u, ...added }));
              field.onChange(names);
            }}
          />
        )}
      />

      <div className="flex items-baseline justify-between rounded-xl bg-adm-soft px-3.5 py-2.5">
        <span className="font-semibold">ຕົກ</span>
        <span className="text-xl font-bold text-adm-ink">{each == null ? "–" : `${kip(each)} / ${unit.trim() || "ອັນ"}`}</span>
      </div>

      <FormError error={save.error} />
      <div className="flex gap-2.5">
        {purchase && <button type="button" onClick={onDone} className="btn-outline">ຍົກເລີກ</button>}
        <button disabled={isSubmitting} className="btn-primary flex-1 text-[17px]">
          {!purchase && <Icon name="plus" />}
          {isSubmitting ? "ກຳລັງບັນທຶກ…" : purchase ? "ບັນທຶກການແກ້ໄຂ" : "ເພີ່ມ"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- History ---------------- */

function PurchaseList({ items, dim, editingId, onEdit }: { items: Purchase[]; dim: boolean; editingId?: number; onEdit: (p: Purchase) => void }) {
  const { remove } = usePurchaseMutations();
  const [deleting, setDeleting] = useState<Purchase | null>(null);

  return (
    <>
      <ul className={cx("overflow-hidden rounded-2xl border border-adm-line bg-white transition-opacity", dim && "opacity-50")}>
        {items.map((p) => (
          <li key={p.id} className={cx("row-hover flex items-start gap-2 border-b border-adm-line py-3 pr-1.5 pl-3.5 last:border-0 sm:items-center", p.id === editingId && "bg-adm-soft")}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold">{p.item}</span>
                {p.kind && <span className="rounded-full bg-adm-soft px-2 py-0.5 text-[11px] font-semibold text-adm-ink">{PURCHASE_KIND_LABEL[p.kind]}</span>}
              </div>
              <div className="text-xs text-[#6E6268]">
                {fmtDay(p.boughtOn)} · {p.qty.toLocaleString("de-DE")} {p.unit ?? ""} · ຈ່າຍ {kip(p.total)}
              </div>
              {p.note && <div className="mt-0.5 text-xs text-[#6E6268] italic">{p.note}</div>}
              {p.images.length > 0 && (
                <div className="mt-1.5 flex gap-1.5">
                  {p.images.map((n, i) =>
                    p.imageUrls[n] ? (
                      // Opens the full photo in a new tab (signed link, valid about an hour).
                      <a key={n} href={p.imageUrls[n]} target="_blank" rel="noopener noreferrer" aria-label={`ເປີດຮູບທີ ${i + 1} ຂອງ ${p.item}`} className="lift block size-12 overflow-hidden rounded-lg border border-adm-line bg-[#F4EEF0]">
                        {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL */}
                        <img src={p.imageUrls[n]} alt="" loading="lazy" className="size-full object-cover" />
                      </a>
                    ) : null,
                  )}
                </div>
              )}
            </div>
            {/* Phone: unit price on top, buttons underneath. Wider screens: one row, price and unit on one line. */}
            <div className="flex flex-none flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-1">
              <div className="pr-2 font-bold whitespace-nowrap text-adm-ink sm:pr-1">
                {kip(perUnit(p.total, p.qty))}
                <span className="text-xs font-medium text-[#6E6268]"> / {p.unit || "ອັນ"}</span>
              </div>
              <div className="flex">
                <button type="button" aria-label={`ແກ້ໄຂ ${p.item}`} onClick={() => onEdit(p)} className="grid size-11 flex-none cursor-pointer place-items-center rounded-full text-adm"><Icon name="edit" size={18} /></button>
                <button type="button" aria-label={`ລຶບ ${p.item}`} onClick={() => setDeleting(p)} className="grid size-11 flex-none cursor-pointer place-items-center rounded-full text-[#B42318]"><Icon name="trash" size={18} /></button>
              </div>
            </div>
          </li>
        ))}
        {!items.length && <li className="py-10 text-center text-[#6E6268]">ບໍ່ມີການຊື້ໃນຊ່ວງນີ້</li>}
      </ul>
      <FormError error={remove.error} />

      {deleting && (
        <ConfirmDialog
          title="ລຶບລາຍການຊື້ນີ້?"
          confirmLabel="ລຶບ"
          tone="danger"
          busy={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting, { onSettled: () => setDeleting(null) })}
        >
          {deleting.item} · {kip(deleting.total)} ({fmtDay(deleting.boughtOn)})
        </ConfirmDialog>
      )}
    </>
  );
}
