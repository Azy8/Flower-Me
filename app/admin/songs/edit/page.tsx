"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { Field, FormError, LoadError } from "@/components/admin/form";
import { SongSegment } from "@/components/admin/SongSegment";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { ApiError } from "@/lib/api";
import { mmss } from "@/lib/format";
import { useDeleteSong, useSaveSong, useSong } from "@/lib/query/songs";
import { songEditDefaults, SongEditSchema, type SongEditOutput } from "@/lib/schemas";
import type { Song } from "@/lib/types";

export default function EditSongPage() {
  const song = useSong(Number(useSearchParams().get("id")));

  if (song.isPending) return <Loading />;
  if (song.error instanceof ApiError && song.error.status === 404) {
    return (
      <>
        <BackHeader title="ແກ້ໄຂເພງ" href="/admin/songs" />
        <p className="py-16 text-center text-[#6E6268]">ບໍ່ພົບເພງນີ້</p>
      </>
    );
  }
  if (song.isError) return <LoadError onRetry={() => song.refetch()} />;
  return <SongForm key={song.data.id} song={song.data} />;
}

function SongForm({ song }: { song: Song }) {
  const router = useRouter();
  const save = useSaveSong();
  const del = useDeleteSong();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [segmentOk, setSegmentOk] = useState(true); // typed segment times are valid
  const { register, control, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(SongEditSchema),
    defaultValues: songEditDefaults(song),
  });
  const [startSec, endSec] = useWatch({ control, name: ["startSec", "endSec"] });

  const onSubmit = (data: SongEditOutput) =>
    save.mutateAsync({ id: song.id, data }).then(() => router.push("/admin/songs"), () => {});
  const remove = () => del.mutate(song.id, { onSuccess: () => router.push("/admin/songs") });

  return (
    <>
      <BackHeader title="ແກ້ໄຂເພງ" href="/admin/songs" />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="panel m-4 gap-4">
        <Field label="ຊື່ເພງ (ສະແດງເທິງກາດ)" error={errors.title?.message}>
          <input className="field" aria-invalid={!!errors.title} {...register("title")} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="label">ທ່ອນເລີ່ມຕົ້ນ (ກາດໃໝ່ຈະໃຊ້ທ່ອນນີ້)</span>
          <SongSegment
            url={song.url}
            start={startSec}
            end={endSec}
            onChange={(s, e) => {
              setValue("startSec", s, { shouldDirty: true });
              setValue("endSec", e, { shouldDirty: true, shouldValidate: true });
            }}
            onValidity={setSegmentOk}
          />
          {errors.endSec && <span role="alert" className="text-xs font-semibold text-[#B42318]">{errors.endSec.message}</span>}
          {song.duration && <span className="hint">ຄວາມຍາວເພງ {mmss(song.duration)} · ໃຊ້ໃນ {song.cardCount} ກາດ</span>}
        </div>
        <FormError error={save.error ?? del.error} />
        <button disabled={isSubmitting || !segmentOk} className="btn-primary text-[17px]">ບັນທຶກ</button>

        {confirmDelete ? (
          <div role="alertdialog" aria-label="ຢືນຢັນການລຶບ" className="rounded-[14px] border-2 border-[#B42318] bg-[#FEECEA] p-3">
            <p className="text-sm font-bold text-[#8A1C12]">ລຶບເພງນີ້?{song.cardCount > 0 && ` ກາດ ${song.cardCount} ໃບທີ່ໃຊ້ເພງນີ້ຈະບໍ່ມີເພງ`}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
              <button type="button" disabled={del.isPending} onClick={remove} className="btn flex-1 rounded-xl bg-[#B42318] text-white">ລຶບເພງ</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="btn rounded-xl border-2 border-[#F3B8B2] bg-white text-[#B42318]"><Icon name="trash" />ລຶບເພງ</button>
        )}
      </form>
    </>
  );
}
