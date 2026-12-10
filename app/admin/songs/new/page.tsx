"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { Field, FormError } from "@/components/admin/form";
import { SongSegment } from "@/components/admin/SongSegment";
import { SongSource } from "@/components/admin/SongSource";
import { Icon } from "@/components/icons";
import { useUploadSong } from "@/lib/query/songs";
import { SONG_MAX_MB, SongUploadSchema, type SongUploadOutput } from "@/lib/schemas";

/** Duration in seconds, read by the browser from the file's metadata. */
const readDuration = (src: string) =>
  new Promise<number | undefined>((resolve) => {
    const a = new Audio();
    a.preload = "metadata";
    a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : undefined);
    a.onerror = () => resolve(undefined);
    a.src = src;
  });

/** Local preview of the picked file: a blob: URL (never leaves the browser) + its duration. */
type Preview = { url: string; duration?: number };

export default function NewSongPage() {
  const router = useRouter();
  const upload = useUploadSong();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [segmentOk, setSegmentOk] = useState(true); // typed segment times are valid
  const { register, control, handleSubmit, setValue, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(SongUploadSchema),
    defaultValues: { file: undefined, title: "", startSec: 0, endSec: null },
  });
  const [file, title, startSec, endSec] = useWatch({ control, name: ["file", "title", "startSec", "endSec"] });

  // Free the blob: URL when the file is replaced or the page closes (otherwise the file stays in memory).
  const previewUrl = preview?.url;
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  // A file input can't be "controlled" with a value, so we store the picked File with setValue.
  const pick = (f?: File) => {
    if (!f) return;
    setValue("file", f, { shouldValidate: true });
    if (!getValues("title")) setValue("title", f.name.replace(/\.[^.]+$/, "").slice(0, 150), { shouldValidate: true });
    // New song → segment back to "whole song".
    setValue("startSec", 0);
    setValue("endSec", null, { shouldValidate: true });
    setSegmentOk(true);
    const url = URL.createObjectURL(f);
    setPreview({ url });
    // Ignore the result if another file was picked in the meantime.
    void readDuration(url).then((duration) => setPreview((p) => (p?.url === url ? { url, duration } : p)));
  };

  const onSubmit = async (data: SongUploadOutput) => {
    try {
      await upload.mutateAsync({ ...data, duration: preview?.duration ?? (await readDuration(preview?.url ?? "")) });
      router.push("/admin/songs");
    } catch {
      // shown by <FormError> from upload.error
    }
  };

  return (
    <>
      <BackHeader title="ອັບໂຫລດເພງເຂົ້າຄັງ" href="/admin/songs" />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="panel m-4 gap-4">
        <SongSource />
        <div className="flex flex-col gap-1.5">
          <span className="label">ໄຟລ໌ເພງ</span>
          <label className="relative flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-adm bg-adm-soft/50 px-4 text-sm text-adm">
            <Icon name="music" />
            {file instanceof File ? (
              <span className="min-w-0 truncate"><b>{file.name}</b> (ກົດເພື່ອປ່ຽນ)</span>
            ) : (
              <span>ເລືອກໄຟລ໌ເພງ (mp3, m4a — ບໍ່ເກີນ {SONG_MAX_MB}MB)</span>
            )}
            {/* key: a fresh native input per file, so picking the same file again still fires onChange */}
            <input key={preview?.url ?? "empty"} type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a" onChange={(e) => pick(e.target.files?.[0])} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          {errors.file && <span role="alert" className="text-xs font-semibold text-[#B42318]">{errors.file.message}</span>}
        </div>

        <Field label="ຊື່ເພງ (ສະແດງເທິງກາດ)" count={`${title.length}/150`} error={errors.title?.message}>
          <input placeholder="ເຊັ່ນ Perfect - Ed Sheeran" className="field" aria-invalid={!!errors.title} {...register("title")} />
        </Field>

        {/* Optional: shown once a file is picked. Skipping it = the whole song (0:00 → end). */}
        {preview && (
          <div className="flex flex-col gap-1.5">
            <span className="label">ທ່ອນແນະນຳ <span className="font-normal text-[#6E6268]">(ບໍ່ບັງຄັບ)</span></span>
            <span className="hint">ຕອນສ້າງກາດ ຈະໃຊ້ທ່ອນນີ້ເປັນຄ່າເລີ່ມຕົ້ນ (ປ່ຽນໄດ້ແຕ່ລະກາດ) · ບໍ່ເລືອກ = ຫຼິ້ນທັງເພງ</span>
            <SongSegment
              key={preview.url}
              url={preview.url}
              start={startSec}
              end={endSec}
              onChange={(s, e) => {
                setValue("startSec", s);
                setValue("endSec", e, { shouldValidate: true });
              }}
              onValidity={setSegmentOk}
            />
            {errors.endSec && <span role="alert" className="text-xs font-semibold text-[#B42318]">{errors.endSec.message}</span>}
          </div>
        )}

        <FormError error={upload.error} />
        <button disabled={isSubmitting || !segmentOk} className="btn-primary text-[17px]">{isSubmitting ? "ກຳລັງອັບໂຫລດ…" : "ເພີ່ມເພງເຂົ້າຄັງ"}</button>
      </form>
    </>
  );
}
