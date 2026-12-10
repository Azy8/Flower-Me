"use client";

import Link from "next/link";
import { useState } from "react";
import { LoadError } from "@/components/admin/form";
import { Pager } from "@/components/admin/Pager";
import { SongSource } from "@/components/admin/SongSource";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { cx, mmss } from "@/lib/format";
import { useSongs } from "@/lib/query/songs";

export default function SongsPage() {
  const [page, setPage] = useState(1);
  const songs = useSongs(page);

  return (
    <main className="flex flex-col gap-3 px-4 pt-4 pb-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold">ຄັງເພງ</h1>
        <Link href="/admin/songs/new" className="btn-primary min-h-11 text-sm"><Icon name="plus" size={18} />ອັບໂຫລດເພງ</Link>
      </div>
      <SongSource />

      {songs.isPending ? (
        <Loading />
      ) : songs.isError ? (
        <LoadError onRetry={() => songs.refetch()} />
      ) : (
        <>
          <ul className={cx("overflow-hidden rounded-2xl border border-adm-line bg-white transition-opacity", songs.isPlaceholderData && "opacity-50")}>
            {songs.data.items.map((s) => (
              <li key={s.id} className="border-b border-adm-line last:border-0">
                <Link href={`/admin/songs/edit?id=${s.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-adm-bg">
                  <span className="grid size-11 flex-none place-items-center rounded-xl bg-adm-soft text-adm"><Icon name="music" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.title}</div>
                    <div className="text-xs text-[#6E6268]">ທ່ອນ {mmss(s.startSec)} – {s.endSec == null ? "ຈົບ" : mmss(s.endSec)} · ໃຊ້ໃນ {s.cardCount} ກາດ</div>
                  </div>
                  <Icon name="chevron" className="text-[#B9AEB3]" />
                </Link>
              </li>
            ))}
            {!songs.data.items.length && <li className="py-12 text-center text-[#6E6268]">ຍັງບໍ່ມີເພງ ກົດ “ອັບໂຫລດເພງ”</li>}
          </ul>
          <Pager page={songs.data.page} pages={songs.data.pages} setPage={setPage} />
        </>
      )}
    </main>
  );
}
