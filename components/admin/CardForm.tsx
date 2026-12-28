"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { DateInput } from "@/components/admin/DateInput";
import { applyServerErrors, Field, FormError } from "@/components/admin/form";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { QrPanel } from "@/components/admin/QrPanel";
import { SongSegment } from "@/components/admin/SongSegment";
import { Icon } from "@/components/icons";
import { useDeleteCard, useSaveCard } from "@/lib/query/cards";
import { useMe } from "@/lib/query/shop";
import { useSongOptions } from "@/lib/query/songs";
import { cardDefaults, CardSchema, type CardOutput } from "@/lib/schemas";
import { cardPath, siteUrl } from "@/lib/site";
import type { Card } from "@/lib/types";

/** Create (no card) or edit a greeting card. Editing shows the QR panel and delete. */
export function CardForm({ card }: { card?: Card }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: songs = [] } = useSongOptions();
  const save = useSaveCard();
  const del = useDeleteCard();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [segmentOk, setSegmentOk] = useState(true); // typed segment times are valid

  const { register, control, handleSubmit, setValue, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(CardSchema),
    defaultValues: cardDefaults(card),
  });

  // useWatch subscribes to fields and re-renders on change: counters + song segment editor.
  // (Preferred over watch(): it works with the React Compiler's memoization.)
  const [title, message, caption, eventDate, songId, songStart, songEnd] = useWatch({ control, name: ["title", "message", "caption", "eventDate", "songId", "songStart", "songEnd"] });
  const song = songs.find((s) => s.id === songId);

  const onSubmit = async (data: CardOutput) => {
    try {
      await save.mutateAsync({ id: card?.id, data });
      if (!card) reset(); // Next keeps this page alive in the background: start blank next time
      router.push("/admin/cards");
    } catch (e) {
      applyServerErrors(e, setError);
    }
  };
  const remove = () => del.mutate(card!.id, { onSuccess: () => router.push("/admin/cards") });

  const form = (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="panel gap-4">
      <Field label="ຫົວຂໍ້ (ສະແດງໜ້າຈົດໝາຍ)" count={`${title.length}/150`} error={errors.title?.message}>
        <input placeholder="ຕົວຢ່າງ: ສຸກສັນວັນເກີດ…" className="field" aria-invalid={!!errors.title} {...register("title")} />
      </Field>
      <Field label="ຂໍ້ຄວາມ (ສະແດງຫຼັງເປີດຈົດໝາຍ)" count={`${message.length}/5000`} error={errors.message?.message}>
        <textarea rows={6} placeholder="ຂຽນຄຳອວຍພອນ…" className="field py-3 leading-relaxed" {...register("message")} />
      </Field>

      <Controller
        control={control}
        name="images"
        render={({ field }) => <ImagePicker label="ຮູບພາບ" images={field.value} onChange={field.onChange} max={5} />}
      />
      {errors.images && <p role="alert" className="text-xs font-semibold text-[#B42318]">{errors.images.message}</p>}

      {/* Optional: the card opens with this bouquet assembling itself, then it stays as the background. */}
      <div className="flex flex-col gap-1.5 rounded-2xl border border-adm-line bg-adm-soft/40 p-3">
        <Controller
          control={control}
          name="bouquet"
          render={({ field }) => (
            <ImagePicker
              label="ຮູບຊໍ່ດອກໄມ້ · ແອນິເມຊັນຕອນເປີດກາດ"
              hint="ບໍ່ບັງຄັບ"
              images={field.value ? [field.value] : []}
              onChange={(urls) => field.onChange(urls[0] ?? "")}
              max={1}
            />
          )}
        />
        <p className="hint">ເມື່ອລູກຄ້າສະແກນ ຊໍ່ດອກໄມ້ຈະຄ່ອຍໆປະກອບຂຶ້ນກ່ອນ ແລ້ວຈຶ່ງຂຶ້ນກາດ · ຮູບທີ່ເຫັນທັງຊໍ່ ພື້ນຫຼັງລຽບ ຈະອອກມາງາມທີ່ສຸດ</p>
      </div>

      <Field label="ຂໍ້ຄວາມກ້ອງຮູບ (ບໍ່ບັງຄັບ)" count={`${caption.length}/100`} error={errors.caption?.message}>
        <input placeholder="ເຊັ່ນ ຄວາມຊົງຈຳຂອງເຮົາ 💗" className="field" {...register("caption")} />
      </Field>

      <Field label="ວັນສຳຄັນ (ສະແດງໃນກາດ)" hint="ຖ້າບໍ່ເລືອກຈະສະແດງວັນທີ່ສ້າງແທນ">
        <span className="flex gap-2">
          <Controller control={control} name="eventDate" render={({ field }) => <DateInput className="flex-1" value={field.value ?? ""} onChange={field.onChange} />} />
          {eventDate && <button type="button" onClick={() => setValue("eventDate", "", { shouldDirty: true })} className="btn-outline min-h-[50px] rounded-xl px-4 text-sm">ລ້າງຂໍ້ມູນ</button>}
        </span>
      </Field>

      <div className="flex flex-col gap-1.5">
        <span className="flex justify-between">
          <label htmlFor="song" className="label">ເພງປະກອບ (ບໍ່ບັງຄັບ)</label>
          <Link href="/admin/songs" className="text-xs font-semibold text-adm">ຈັດການເພງ →</Link>
        </span>
        <select
          id="song"
          className="field"
          value={songId ?? ""}
          onChange={(e) => {
            // Choosing another song resets the custom segment → the song's default segment applies.
            setValue("songId", e.target.value ? Number(e.target.value) : null, { shouldDirty: true });
            setValue("songStart", null);
            setValue("songEnd", null);
            setSegmentOk(true); // new song → fresh segment editor
          }}
        >
          <option value="">— ບໍ່ມີເພງ —</option>
          {songs.map((s) => <option key={s.id} value={s.id}>🎵 {s.title}</option>)}
        </select>
        {song && (
          <SongSegment
            key={song.id}
            url={song.url}
            start={songStart ?? song.startSec}
            end={songStart == null && songEnd == null ? song.endSec : songEnd}
            onChange={(start, end) => {
              setValue("songStart", start, { shouldDirty: true });
              setValue("songEnd", end, { shouldDirty: true, shouldValidate: true });
            }}
            onValidity={setSegmentOk}
          />
        )}
        {errors.songEnd && <p role="alert" className="text-xs font-semibold text-[#B42318]">{errors.songEnd.message}</p>}
      </div>

      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" className="size-5 accent-[var(--a)]" {...register("enabled")} />
        ເປີດໃຫ້ລູກຄ້າສະແກນໄດ້
      </label>

      <FormError error={save.error ?? del.error} />
      <button disabled={isSubmitting || !segmentOk} className="btn-primary text-[17px]">{isSubmitting ? "ກຳລັງບັນທຶກ…" : card ? "ບັນທຶກການແກ້ໄຂ" : "ສ້າງກາດ + QR"}</button>
    </form>
  );

  return (
    <>
      <BackHeader title={card ? "ແກ້ໄຂກາດ" : "ສ້າງກາດໃໝ່"} href="/admin/cards" />
      <div className="px-4 pt-4 pb-10">
        {card && me ? (
          <div className="grid gap-4 md:grid-cols-[260px_1fr] md:items-start">
            <div className="flex flex-col gap-3 md:sticky md:top-20">
              <QrPanel url={siteUrl(cardPath(card.token))} name={card.title.slice(0, 30)} />
              {confirmDelete ? (
                <div role="alertdialog" aria-label="ຢືນຢັນການລຶບ" className="rounded-[14px] border-2 border-[#B42318] bg-[#FEECEA] p-3">
                  <p className="text-sm font-bold text-[#8A1C12]">ລຶບກາດນີ້? QR ທີ່ພິມໄປແລ້ວຈະໃຊ້ບໍ່ໄດ້ອີກ</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setConfirmDelete(false)} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
                    <button type="button" disabled={del.isPending} onClick={remove} className="btn flex-1 rounded-xl bg-[#B42318] text-white">ລຶບກາດ</button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="btn rounded-xl border-2 border-[#F3B8B2] bg-white text-[#B42318]"><Icon name="trash" />ລຶບກາດ</button>
              )}
            </div>
            {form}
          </div>
        ) : (
          form
        )}
      </div>
    </>
  );
}
