"use client";

import { useMutation } from "@tanstack/react-query";
import { Icon } from "@/components/icons";
import { errorMessage } from "@/lib/api";
import { signedUrls, uploadReceipts } from "@/lib/upload";

type Props = {
  /** stored file names (private receipts bucket) */
  names: string[];
  /** signed URL per file name, for the previews */
  urls: Record<string, string>;
  onChange: (names: string[], newUrls?: Record<string, string>) => void;
  max?: number;
};

/**
 * Photos of a purchase (receipt, the flowers bought…). Files go to the PRIVATE bucket and are
 * shown with short-lived signed links; nothing here is public.
 */
export function ReceiptPicker({ names, urls, onChange, max = 3 }: Props) {
  const uploader = useMutation({
    mutationFn: async (files: File[]) => {
      const added = await uploadReceipts(files);
      return { added, urls: await signedUrls(added) };
    },
  });
  const busy = uploader.isPending;

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    uploader.mutate([...files].slice(0, max - names.length), { onSuccess: (r) => onChange([...names, ...r.added], r.urls) });
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="label">ຮູບ · ບໍ່ບັງຄັບ ({names.length}/{max})</span>
      <div className="flex gap-2.5 overflow-x-auto pb-0.5">
        {names.map((n, i) => (
          <div key={n} className="relative size-[84px] flex-none overflow-hidden rounded-[14px] bg-[#F4EEF0]">
            {urls[n] && (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL, not optimizable
              <img src={urls[n]} alt={`ຮູບທີ ${i + 1}`} className="size-full object-cover" />
            )}
            <button type="button" aria-label={`ລຶບຮູບທີ ${i + 1}`} onClick={() => onChange(names.filter((x) => x !== n))} className="absolute top-1 right-1 grid size-6 cursor-pointer place-items-center rounded-full bg-black/60 text-white">
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
        {names.length < max && (
          <label className="relative flex size-[84px] flex-none cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[14px] border-2 border-dashed border-adm bg-adm-soft text-center text-xs font-bold text-adm">
            <Icon name="image" />
            {busy ? "ກຳລັງອັບໂຫຼດ…" : "ເພີ່ມຮູບ"}
            {/* capture is not forced: on phones the picker offers both camera and gallery */}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={(e) => (upload(e.target.files), (e.target.value = ""))} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        )}
      </div>
      <span className="hint">ເຊັ່ນ ຮູບໃບບິນ ຫຼື ຮູບຂອງທີ່ຊື້ · ເຫັນສະເພາະເຈົ້າຂອງຮ້ານ</span>
      {uploader.error && <p role="alert" className="text-sm text-[#B42318]">{errorMessage(uploader.error)}</p>}
    </div>
  );
}
