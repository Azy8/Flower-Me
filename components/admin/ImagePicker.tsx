"use client";

import { Icon } from "@/components/icons";
import { errorMessage } from "@/lib/api";
import { useUploadImages } from "@/lib/query/products";

type Props = { label: string; images: string[]; onChange: (urls: string[]) => void; max: number; /** text on the right of the label (default: the cover-photo hint) */ hint?: string };

/** Upload + order images; the first image is the cover. Used by products and cards. */
export function ImagePicker({ label, images, onChange, max, hint = "ຮູບທຳອິດຈະເປັນຮູບໜ້າປົກ" }: Props) {
  const uploader = useUploadImages();
  const busy = uploader.isPending;
  const error = uploader.error ? errorMessage(uploader.error) : "";

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    uploader.mutate([...files].slice(0, max - images.length), { onSuccess: ({ urls }) => onChange([...images, ...urls]) });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="label">{label} ({images.length}/{max})</span>
        <span className="hint">{hint}</span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-0.5">
        {images.map((url, i) => (
          <div key={url} className="relative size-[84px] flex-none overflow-hidden rounded-[14px] bg-[#F4EEF0]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`ຮູບທີ ${i + 1}`} className="size-full object-cover" />
            {max === 1 ? null : i === 0 ? (
              <span className="absolute top-1.5 left-1.5 rounded-full bg-adm px-2 text-[10px] font-bold text-white">ປົກ</span>
            ) : (
              <button type="button" onClick={() => onChange([url, ...images.filter((u) => u !== url)])} className="absolute bottom-1 left-1 cursor-pointer rounded-full bg-black/60 px-2 text-[10px] font-bold text-white">
                ຕັ້ງເປັນປົກ
              </button>
            )}
            <button type="button" aria-label={`ລຶບຮູບທີ ${i + 1}`} onClick={() => onChange(images.filter((u) => u !== url))} className="absolute top-1 right-1 grid size-6 cursor-pointer place-items-center rounded-full bg-black/60 text-white">
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
        {images.length < max && (
          <label className="relative flex size-[84px] flex-none cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[14px] border-2 border-dashed border-adm bg-adm-soft text-xs font-bold text-adm">
            <Icon name="image" />
            {busy ? "ກຳລັງອັບໂຫຼດ…" : "ເພີ່ມຮູບ"}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={(e) => upload(e.target.files)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-[#B42318]">{error}</p>}
    </div>
  );
}
