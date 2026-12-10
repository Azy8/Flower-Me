import { Icon } from "@/components/icons";

/** External site where shop owners can download an MP3 before uploading it to the song library. */
const SONG_SOURCE_URL = "https://mp3j.cc/th";

/**
 * Hint card linking to the MP3 download site. Opens in a new tab; rel="noopener noreferrer"
 * stops the external page from controlling this tab (window.opener) or seeing our URL (Referer).
 */
export function SongSource() {
  return (
    <a
      href={SONG_SOURCE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-2xl border border-adm-line bg-adm-bg px-3.5 py-3 hover:bg-adm-soft"
    >
      <span className="grid size-10 flex-none place-items-center rounded-xl bg-adm-soft text-adm"><Icon name="download" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">ຍັງບໍ່ມີໄຟລ໌ເພງ? ໂຫລດ MP3 ໄດ້ທີ່ນີ້</span>
        <span className="block text-xs text-[#6E6268]">ໂຫລດເປັນ .mp3 ແລ້ວກັບມາກົດ “ອັບໂຫລດເພງ”</span>
      </span>
      <Icon name="external" size={18} className="flex-none text-adm" />
    </a>
  );
}
