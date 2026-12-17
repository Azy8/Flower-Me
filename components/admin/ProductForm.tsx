"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { BackHeader, BottomBar, Switch } from "@/components/admin/AdminShell";
import { applyServerErrors, Field, FormError } from "@/components/admin/form";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { NumberInput } from "@/components/admin/NumberInput";
import { Icon } from "@/components/icons";
import { AVAILABILITY_LABEL, cx, kip, TAG_LABEL } from "@/lib/format";
import { useDeleteProduct, useSaveProduct } from "@/lib/query/products";
import { productDefaults, ProductSchema, type ProductOutput } from "@/lib/schemas";
import type { AdminCategory, AdminProduct, ProductTag } from "@/lib/types";

/**
 * Create (no product) or edit (with product).
 * The page loads `product`/`categories` first and only then mounts this form,
 * because RHF reads `defaultValues` once, on mount.
 */
export function ProductForm({ product, categories }: { product?: AdminProduct; categories: AdminCategory[] }) {
  const router = useRouter();
  const save = useSaveProduct();
  const del = useDeleteProduct();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register, // wires a native input: value, onChange, onBlur, ref
    control, // for custom components (Switch, ImagePicker) via <Controller>
    handleSubmit, // runs zod validation, then calls onSubmit with the *output* type
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(ProductSchema), defaultValues: productDefaults(product, categories[0]?.id) });
  const [price, cost] = useWatch({ control, name: ["price", "cost"] }); // raw input strings, for the live profit hint

  const onSubmit = async (data: ProductOutput) => {
    try {
      await save.mutateAsync({ id: product?.id, data });
      if (!product) reset(); // Next keeps this page alive in the background: start blank next time
      router.push("/admin");
    } catch (e) {
      applyServerErrors(e, setError); // server-side field errors → under the right input
    }
  };
  const remove = () => del.mutate(product!.id, { onSuccess: () => router.push("/admin") });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <BackHeader title={product ? "ແກ້ໄຂສິນຄ້າ" : "ເພີ່ມສິນຄ້າ"} />
      <div className="flex flex-col gap-3.5 px-4 pt-4 pb-32">
        <Controller
          control={control}
          name="images"
          render={({ field, fieldState }) => (
            <>
              <ImagePicker label="ຮູບສິນຄ້າ" images={field.value} onChange={field.onChange} max={8} />
              {fieldState.error && <p role="alert" className="text-xs font-semibold text-[#B42318]">{fieldState.error.message}</p>}
            </>
          )}
        />

        <Field label="ຊື່ສິນຄ້າ" error={errors.name?.message}>
          <input placeholder="ເຊັ່ນ ຊໍ່ກຸຫຼາບແດງ" className="field" aria-invalid={!!errors.name} {...register("name")} />
        </Field>

        <Field label="ໝວດໝູ່" error={errors.categoryId?.message}>
          {/* <select> values are strings; setValueAs turns them into the number the schema expects. */}
          <select className="field" aria-invalid={!!errors.categoryId} {...register("categoryId", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}>
            <option value="" disabled>ເລືອກໝວດໝູ່</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        <div className="flex gap-2.5">
          <div className="min-w-0 flex-1">
            <Field label="ລາຄາ (₭)" error={errors.price?.message}>
              <Controller control={control} name="price" render={({ field }) => <NumberInput placeholder="750,000" className="field" aria-invalid={!!errors.price} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />} />
            </Field>
          </div>
        </div>

        {/* Several labels per product: each one toggles on / off. */}
        <Controller
          control={control}
          name="tags"
          render={({ field }) => (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="label mb-1.5">ປ້າຍ · ເລືອກໄດ້ຫຼາຍອັນ</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TAG_LABEL) as ProductTag[]).map((t) => {
                  const on = field.value.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? field.value.filter((x) => x !== t) : [...field.value, t])}
                      className={cx(
                        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold",
                        on ? "border-adm bg-adm text-white" : "border-adm-line bg-white text-[#2B2226]",
                      )}
                    >
                      {on && <Icon name="check" size={16} />}
                      {TAG_LABEL[t]}
                    </button>
                  );
                })}
              </div>
              <span className="hint">ປ້າຍ “ແນະນຳ” ຈະຂຶ້ນໃນແຖບເລື່ອນສິນຄ້າແນະນຳ ໜ້າຮ້ານ</span>
            </fieldset>
          )}
        />

        <Controller
          control={control}
          name="availability"
          render={({ field }) => (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="label mb-1.5">ສະຖານະ (ລູກຄ້າເຫັນໃນໜ້າຮ້ານ)</legend>
              <div className="flex gap-2">
                {([[null, "ບໍ່ລະບຸ"], ["ORDER", AVAILABILITY_LABEL.ORDER], ["READY", AVAILABILITY_LABEL.READY]] as const).map(([v, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={field.value === v}
                    onClick={() => field.onChange(v)}
                    className={cx(
                      "min-h-12 flex-1 cursor-pointer rounded-xl border-2 text-[15px] font-bold",
                      field.value === v ? "border-adm bg-adm text-white" : "border-adm-line bg-white text-[#2B2226]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="hint">ອໍເດີ = ຕ້ອງສັ່ງລ່ວງໜ້າ · ພ້ອມສົ່ງ = ມີຂອງພ້ອມສົ່ງເລີຍ</span>
              {/* Prep time is shown to customers only for ອໍເດີ products, so it is asked only then. */}
              {field.value === "ORDER" && (
                <Field label="ເວລາທີ່ໃຊ້ຈັດ (ລູກຄ້າເຫັນເມື່ອເປັນ ອໍເດີ)" error={errors.prepTime?.message}>
                  <input placeholder="ເຊັ່ນ 2-3 ຊົ່ວໂມງ, 1 ມື້" className="field" {...register("prepTime")} />
                </Field>
              )}
            </fieldset>
          )}
        />

        <Field label="ລາຄາຕົ້ນທຶນ (₭) · ບໍ່ບັງຄັບ" error={errors.cost?.message} hint={<CostHint price={price} cost={cost} />}>
          <Controller control={control} name="cost" render={({ field }) => <NumberInput placeholder="ເຊັ່ນ 400,000" className="field" aria-invalid={!!errors.cost} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} name={field.name} />} />
        </Field>

        <Field label="ລາຍລະອຽດ" error={errors.description?.message}>
          <textarea rows={4} placeholder="ເຊັ່ນ ຊະນິດດອກໄມ້ ຈຳນວນດອກ" className="field py-3 leading-relaxed" {...register("description")} />
        </Field>

        <Field label="ຂະໜາດຊໍ່" error={errors.size?.message}>
          <input placeholder="ເຊັ່ນ 30 × 45 ຊມ" className="field" {...register("size")} />
        </Field>

        <div className="flex items-center gap-3 rounded-2xl border border-adm-line bg-white px-3.5 py-2.5">
          <Controller control={control} name="visible" render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="ສະແດງໃນໜ້າຮ້ານ" />} />
          <div>
            <div className="font-bold">ສະແດງໃນໜ້າຮ້ານ</div>
            <div className="hint">ປິດໄວ້ໄດ້ ຖ້າຍັງບໍ່ພ້ອມຂາຍ</div>
          </div>
        </div>

        <FormError error={save.error ?? del.error} />

        {product &&
          (confirmDelete ? (
            <div role="alertdialog" aria-label="ຢືນຢັນການລຶບ" className="rounded-[14px] border-2 border-[#B42318] bg-[#FEECEA] p-3.5">
              <div className="font-bold text-[#8A1C12]">ລຶບສິນຄ້ານີ້ອອກຈາກໜ້າຮ້ານ?</div>
              <p className="mt-0.5 mb-2.5 text-[13px] text-[#6E6268]">ລຶບແລ້ວລູກຄ້າຈະບໍ່ເຫັນສິນຄ້ານີ້ອີກ</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
                <button type="button" disabled={del.isPending} onClick={remove} className="btn flex-1 rounded-xl bg-[#B42318] text-white">ລຶບສິນຄ້າ</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="btn rounded-xl border-2 border-[#B42318] bg-white text-[#B42318]">
              <Icon name="trash" />
              ລຶບສິນຄ້ານີ້
            </button>
          ))}
      </div>

      <BottomBar>
        <button type="button" onClick={() => router.push("/admin")} className="btn-outline">ຍົກເລີກ</button>
        <button disabled={isSubmitting} className="btn-primary flex-1 text-[17px]">{isSubmitting ? "ກຳລັງບັນທຶກ…" : "ບັນທຶກສິນຄ້າ"}</button>
      </BottomBar>
    </form>
  );
}

/** "Profit per item" under the cost field. Owner-only: customers never see the cost. */
function CostHint({ price, cost }: { price: string; cost: string }) {
  if (!/^\d+$/.test(cost)) return <>ເຫັນສະເພາະເຈົ້າຂອງຮ້ານ ລູກຄ້າບໍ່ເຫັນ · ເບິ່ງລາຄາອຸປະກອນໄດ້ໃນແຖບ “ຕົ້ນທຶນ”</>;
  if (!/^\d+$/.test(price)) return null;
  const profit = Number(price) - Number(cost);
  const pct = Number(price) > 0 ? Math.round((profit / Number(price)) * 100) : 0;
  return (
    <span className={profit < 0 ? "font-semibold text-[#B42318]" : "font-semibold text-[#1E7B4A]"}>
      ກຳໄລຕໍ່ອັນ {kip(profit)} ({pct}%)
    </span>
  );
}
