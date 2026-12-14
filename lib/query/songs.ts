"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, unwrap } from "@/lib/api";
import type { SongEditOutput, SongUploadOutput } from "@/lib/schemas";
import { db, fileUrl } from "@/lib/supabase";
import type { Song, SongOption } from "@/lib/types";
import { removeFiles, uploadAudio } from "@/lib/upload";
import { except, qk } from "./keys";
import { paged } from "./page";

const SONG_COLUMNS = "id,title,file,duration,startSec:start_sec,endSec:end_sec,cards(count)";
type SongRow = Omit<Song, "url" | "cardCount"> & { file: string; cards: { count: number }[] };
const toSong = (r: unknown): Song => {
  const { file, cards, ...s } = r as SongRow;
  return { ...s, url: fileUrl(file), cardCount: cards[0]?.count ?? 0 };
};

/* ---------------- Songs ---------------- */

export const useSongs = (page: number) =>
  useQuery({
    queryKey: qk.songs.list(page),
    queryFn: () => paged(() => db().from("songs").select(SONG_COLUMNS, { count: "exact" }).order("title"), toSong, page),
    placeholderData: keepPreviousData,
  });

/** Every song, minimal fields: for the card form's dropdown. */
export const useSongOptions = () =>
  useQuery({
    queryKey: qk.songs.options,
    queryFn: async () => {
      const rows = unwrap(await db().from("songs").select("id,title,file,startSec:start_sec,endSec:end_sec").order("title"));
      return rows.map(({ file, ...s }): SongOption => ({ ...(s as Omit<SongOption, "url">), url: fileUrl(file as string) }));
    },
  });

export const useSong = (id: number) =>
  useQuery({ queryKey: qk.songs.detail(id), queryFn: async () => toSong(unwrap(await db().from("songs").select(SONG_COLUMNS).eq("id", id).single())) });

function useInvalidateSongs() {
  const qc = useQueryClient();
  // skip: a key not to refetch (see `except`)
  return (skip?: readonly unknown[]) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.songs.all, ...except(skip) }),
      qc.invalidateQueries({ queryKey: qk.cards.all }), // deleting a song clears it from cards
      qc.invalidateQueries({ queryKey: qk.stats }),
    ]);
}

export function useUploadSong() {
  const invalidate = useInvalidateSongs();
  return useMutation({
    meta: { success: "ອັບໂຫຼດເພງແລ້ວ" },
    mutationFn: async ({ file, title, startSec, endSec, duration }: SongUploadOutput & { duration?: number }) => {
      const name = await uploadAudio(file);
      const res = await db()
        .from("songs")
        .insert({ title, file: name, duration: duration ? Math.min(Math.max(duration, 1), 3600) : null, start_sec: startSec, end_sec: endSec })
        .select(SONG_COLUMNS)
        .single();
      if (res.error) await removeFiles([name]); // no orphan file when the row is refused
      return toSong(unwrap(res));
    },
    onSuccess: () => invalidate(),
  });
}

export function useSaveSong() {
  const invalidate = useInvalidateSongs();
  return useMutation({
    meta: { success: "ບັນທຶກເພງແລ້ວ" },
    mutationFn: async ({ id, data }: { id: number; data: SongEditOutput }) => {
      const rows = unwrap(await db().from("songs").update({ title: data.title, start_sec: data.startSec, end_sec: data.endSec }).eq("id", id).select("id"));
      if (!rows.length) throw new ApiError(404, "NOT_FOUND");
    },
    onSuccess: () => invalidate(),
  });
}

// Cards using the song keep working without music (song_id → NULL in the database).
export function useDeleteSong() {
  const invalidate = useInvalidateSongs();
  return useMutation({
    meta: { success: "ລຶບເພງແລ້ວ" },
    mutationFn: async (id: number) => {
      const rows = unwrap(await db().from("songs").delete().eq("id", id).select("file"));
      if (!rows.length) throw new ApiError(404, "NOT_FOUND");
      await removeFiles([rows[0].file as string]);
    },
    onSuccess: (_d, id) => invalidate(qk.songs.detail(id)),
  });
}
