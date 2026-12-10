"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type InputHTMLAttributes } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { LogoPicker } from "@/components/admin/LogoPicker";
import { BottomBar } from "@/components/admin/AdminShell";
import { applyServerErrors, Field, FormError } from "@/components/admin/form";
import { ThemePicker } from "@/components/admin/ThemePicker";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { cx } from "@/lib/format";
import { qk } from "@/lib/query/keys";
import { useCategories, useProducts } from "@/lib/query/products";
import { useMe, usePreviewAdminColor, useSaveShop } from "@/lib/query/shop";
import { shopDefaults, ShopSchema, type ShopInput } from "@/lib/schemas";
import { ADMIN_COLORS, HUE_TRACK, theme, type AdminColorKey } from "@/lib/themes";
import type { ShopSettings } from "@/lib/types";

export default function ShopPage() {
  const me = useMe(); // already loaded by AdminShell → instant
  if (!me.data) return <Loading />;
  return <ShopForm shop={me.data.shop} />;
}

type TextKey = "name" | "tagline" | "headline" | "lineId" | "whatsapp" | "messenger" | "tiktok" | "phone" | "address" | "hours" | "mapUrl";

function ShopForm({ shop }: { shop: ShopSettings }) {
  const qc = useQueryClient();
  const save = useSaveShop();
  const preview = usePreviewAdminColor();
  const [picker, setPicker] = useState(false);
  // Only needed for the theme preview: categories + first visible products.
  const { data: categories = [] } = useCategories();
  const { data: sample } = useProducts({ page: 1, pageSize: 12, visible: true });

  const { register, control, handleSubmit, getValues, setValue, reset, setError, formState: { errors, isSubmitting, isDirty, isSubmitSuccessful } } = useForm({
    resolver: zodResolver(ShopSchema),
    defaultValues: shopDefaults(shop),
  });
  const [themeKey, adminColor, adminHue] = useWatch({ control, name: ["theme", "adminColor", "adminHue"] });

  // Leaving without saving: drop the color preview by reloading `me` from the server.
  useEffect(() => () => void qc.invalidateQueries({ queryKey: qk.me }), [qc]);

  const field = (k: TextKey, label: string, hint?: string, props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} hint={hint} error={errors[k]?.message}>
      <input className="field" aria-invalid={!!errors[k]} {...props} {...register(k)} />
    </Field>
  );

  // Admin color previews instantly across the whole admin; persisted on save.
  // A preset clears the custom hue; the slider sets one.
  const setColor = (patch: Pick<ShopSettings, "adminColor" | "adminHue">) => {
    setValue("adminColor", patch.adminColor, { shouldDirty: true });
    setValue("adminHue", patch.adminHue, { shouldDirty: true });
    preview(patch);
  };
  const custom = adminHue != null;

  const onSubmit = async (data: ShopInput) => {
    try {
      await save.mutateAsync(data); // unknown keys (e.g. slug, immutable) are stripped by the API
      reset(data, { keepIsSubmitSuccessful: true }); // saved values become the clean state → button shows "saved"
    } catch (e) {
      applyServerErrors(e, setError); // e.g. INVALID_TIKTOK under the TikTok field
    }
  };

  const t = theme(themeKey);
  const dot = (c: string, i: number) => <span key={i} className={cx("size-[22px] rounded-full border-2 border-white shadow-[0_0_0_1px_#D9CDD1]", i > 0 && "-ml-2")} style={{ background: c }} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3.5 px-4 pt-4 pb-28">
      <h1 className="text-[22px] font-bold">ຂໍ້ມູນຮ້ານ</h1>

      <section className="panel">
        <Controller control={control} name="logoUrl" render={({ field: f }) => <LogoPicker value={f.value} onChange={(url) => f.onChange(url)} />} />
        {field("name", "ຊື່ຮ້ານ")}
        {field("tagline", "ຄຳອະທິບາຍໃຕ້ຊື່ຮ້ານ", undefined, { placeholder: "ຮ້ານດອກໄມ້ · ເມືອງ / ບ້ານ" })}
        {field("headline", "ຂໍ້ຄວາມຫົວເວັບ", undefined, { placeholder: "ເບິ່ງແບບດອກໄມ້ທີ່ຮ້ານມີ ເລືອກແລ້ວທັກຮ້ານໄດ້ເລີຍ" })}
      </section>

      <section className="panel">
        <h2 className="font-bold">ໜ້າຕາຂອງຮ້ານ</h2>
        <div className="flex items-center gap-3 rounded-[14px] border border-adm-line bg-adm-bg p-3">
          <span className="flex flex-none">{[t.accent, t.art, t.bg].map(dot)}</span>
          <div>
            <div className="font-bold">{t.name} · {t.code}</div>
            <div className="text-xs text-[#6E6268]">ໜ້າຕາ: {t.layoutName}</div>
          </div>
        </div>
        <button type="button" onClick={() => setPicker(true)} className="btn rounded-xl border-2 border-adm bg-white text-adm">
          <Icon name="palette" />
          ເລືອກແບບໜ້າເວັບ
        </button>
        <p className="hint">ເນື້ອຫາ ສິນຄ້າ ແລະ ຮູບຂອງຮ້ານຍັງຄືເກົ່າ ປ່ຽນສະເພາະໜ້າຕາຂອງໜ້າຮ້ານລູກຄ້າ</p>
      </section>

      <section className="panel">
        <h2 className="font-bold">ຊ່ອງທາງຕິດຕໍ່ (ຊ່ອງໃດວ່າງຈະບໍ່ສະແດງ)</h2>
        {field("whatsapp", "WhatsApp", "ລູກຄ້າກົດແລ້ວຈະມີຂໍ້ຄວາມຊື່ແບບພິມໄວ້ໃຫ້ · ເບີລາວ 020… ຈະປ່ຽນເປັນ +856 ໃຫ້ອັດຕະໂນມັດ", { type: "tel", placeholder: "020 xxxx xxxx" })}
        {field("phone", "ເບີໂທ", undefined, { type: "tel" })}
        {field("lineId", "LINE ID", "ຖ້າເປັນ LINE OA (ຂຶ້ນຕົ້ນດ້ວຍ @) ລູກຄ້າກົດແລ້ວຈະມີຂໍ້ຄວາມຊື່ແບບພິມໄວ້ໃຫ້", { placeholder: "@flowershop" })}
        {field("messenger", "ລິ້ງ Facebook / Messenger", "ຕ້ອງຂຶ້ນຕົ້ນດ້ວຍ https://", { type: "url", placeholder: "https://m.me/..." })}
        {field("tiktok", "TikTok", "ໃສ່ຊື່ຜູ້ໃຊ້ ເຊັ່ນ @flowershop ຫຼື ວາງລິ້ງໂປຣໄຟລ໌ TikTok ກໍໄດ້", { placeholder: "@flowershop" })}
        {field("address", "ທີ່ຢູ່ຮ້ານ")}
        {field("hours", "ເວລາເປີດ-ປິດ", undefined, { placeholder: "08:00–20:00" })}
        {field("mapUrl", "ລິ້ງແຜນທີ່ຮ້ານ (Google Maps)", "ເປີດ Google Maps → ກົດຮ້ານ → ແບ່ງປັນ → ສຳເນົາລິ້ງ ແລ້ວວາງໃສ່ນີ້", { type: "url", placeholder: "https://maps.app.goo.gl/..." })}
      </section>

      <section className="panel">
        <h2 className="font-bold">ສີຂອງແອັດມິນ</h2>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(ADMIN_COLORS) as AdminColorKey[]).map((k) => {
            const on = !custom && adminColor === k;
            return (
              <button
                key={k}
                type="button"
                aria-label={`ສີແອັດມິນ ${ADMIN_COLORS[k].name}`}
                aria-pressed={on}
                onClick={() => setColor({ adminColor: k, adminHue: null })}
                className="grid size-12 cursor-pointer place-items-center rounded-full border-[3px] border-white text-white"
                style={{ background: ADMIN_COLORS[k].a, boxShadow: `0 0 0 ${on ? 3 : 1}px ${on ? ADMIN_COLORS[k].a : "#D9CDD1"}` }}
              >
                {on && <Icon name="check" />}
              </button>
            );
          })}
        </div>
        <label className="mt-1 flex flex-col gap-2">
          <span className="label">ຫຼື ເລື່ອນເລືອກໂທນສີເອງ</span>
          <input
            type="range"
            min={0}
            max={359}
            value={adminHue ?? 0}
            aria-valuetext={custom ? `ໂທນ ${adminHue}°` : "ຍັງບໍ່ໄດ້ເລືອກ"}
            onChange={(e) => setColor({ adminColor, adminHue: Number(e.target.value) })}
            className="hue-slider"
            style={{ background: HUE_TRACK }}
          />
        </label>
        <p className="hint">ສີທີ່ເລືອກ: {custom ? `ກຳນົດເອງ (ໂທນ ${adminHue}°)` : ADMIN_COLORS[adminColor].name} · ປ່ຽນສະເພາະສີຂອງແອັດມິນ ບໍ່ກະທົບໜ້າຮ້ານຂອງລູກຄ້າ</p>
      </section>

      <FormError error={save.error} />

      <BottomBar>
        <button disabled={isSubmitting} className="btn-primary flex-1 text-[17px]">
          {isSubmitting ? "ກຳລັງບັນທຶກ…" : isSubmitSuccessful && !isDirty ? "ບັນທຶກແລ້ວ ✓" : "ບັນທຶກຂໍ້ມູນຮ້ານ"}
        </button>
      </BottomBar>

      {picker && (
        <ThemePicker
          shop={{ ...shop, ...getValues(), categories, products: sample?.items ?? [] }}
          onClose={() => setPicker(false)}
          onApply={(key) => {
            setValue("theme", key, { shouldDirty: true });
            setPicker(false);
          }}
        />
      )}
    </form>
  );
}
