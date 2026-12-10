"use client";

import { Icon } from "@/components/icons";
import { errorMessage } from "@/lib/api";
import { useUploadImages } from "@/lib/query/products";

type Props = { value: string | null; onChange: (url: string | null) => void };

/**
 * Shop logo: one image, shown in the storefront header and as the browser tab icon.
 * Empty = the default leaf icon. Uses the same upload API as products (server re-encodes to webp).
 */
export function LogoPicker({ value, onChange }: Props) {
  const uploader = useUploadImages();
  const error = uploader.error ? errorMessage(uploader.error) : "";

  const upload = (file?: File) => {
    if (file) uploader.mutate([file], { onSuccess: ({ urls }) => onChange(urls[0] ?? null) });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">ໂລໂກ້ຮ້ານ (ບໍ່ບັງຄັບ)</span>
      <div className="flex items-center gap-3">
        <div className="grid size-16 flex-none place-items-center overflow-hidden rounded-[18px] bg-adm text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="ໂລໂກ້ຮ້ານ" className="size-full bg-white object-cover" /> : <Icon name="leaf" size={28} />}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="btn-outline relative min-h-11 cursor-pointer rounded-xl px-4 text-sm">
            <Icon name="image" size={18} />
            {uploader.isPending ? "ກຳລັງອັບໂຫລດ…" : value ? "ປ່ຽນໂລໂກ້" : "ອັບໂຫລດໂລໂກ້"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploader.isPending}
              // reset so choosing the same file again still fires onChange
              onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="btn min-h-11 rounded-xl border-2 border-[#F3B8B2] bg-white px-4 text-sm text-[#B42318]">
              ໃຊ້ໄອຄອນເດີມ
            </button>
          )}
        </div>
      </div>
      <span className="hint">ສະແດງຂ້າງຊື່ຮ້ານ ແລະ ເປັນໄອຄອນແທັບເວັບ · ແນະນຳຮູບສີ່ຫຼ່ຽມຈັດຕຸລັດ (1:1) · ບໍ່ໃສ່ = ໃຊ້ໄອຄອນໃບໄມ້ເດີມ</span>
      {error && <span role="alert" className="text-xs font-semibold text-[#B42318]">{error}</span>}
    </div>
  );
}
