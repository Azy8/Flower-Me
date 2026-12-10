"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { maskTime, mmssPad, timeToSec } from "@/lib/format";

type Props = {
  url: string;
  start: number;
  end: number | null;
  /** Called only with valid values (start < end ≤ song length). */
  onChange: (start: number, end: number | null) => void;
  /** Reports whether the typed times are valid, so the parent can block saving. */
  onValidity?: (ok: boolean) => void;
};

type Text = { start: string; end: string };
type Errors = { start?: string; end?: string };

/**
 * Rules for a segment. `duration` is unknown (undefined) until the audio metadata loads;
 * the length checks start as soon as it is known.
 */
function validate(s: number, e: number | null, duration?: number): Errors {
  const len = duration ? ` (${mmssPad(duration)})` : "";
  const errors: Errors = {};
  if (duration && s >= duration) errors.start = `ຈຸດເລີ່ມຕ້ອງນ້ອຍກວ່າຄວາມຍາວເພງ${len}`;
  if (e != null && e <= s) errors.end = "ຈຸດຈົບຕ້ອງຫຼາຍກວ່າຈຸດເລີ່ມ";
  else if (duration && e != null && e > duration) errors.end = `ຈຸດຈົບຕ້ອງບໍ່ເກີນຄວາມຍາວເພງ${len}`;
  return errors;
}

/** Empty start = 0:00; empty end = until the end of the song. */
const toSeconds = (t: Text) => ({ s: timeToSec(t.start) ?? 0, e: timeToSec(t.end) });

/**
 * Player + segment picker ("ທ່ອນ"): start/end typed as MM:SS (digits only, auto-formatted),
 * set from the playhead, and preview the segment.
 * Remount with `key={url}` when the song changes.
 */
export function SongSegment({ url, start, end, onChange, onValidity }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [text, setText] = useState<Text>({ start: mmssPad(start), end: end == null ? "" : mmssPad(end) });
  const [duration, setDuration] = useState<number>();
  const [previewing, setPreviewing] = useState(false);

  const { s, e } = toSeconds(text);
  const errors = validate(s, e, duration); // derived during render: always matches what is on screen
  const ok = !errors.start && !errors.end;

  // Single place where values leave the component: validate, report, emit only if valid.
  const commit = (next: Text, dur = duration) => {
    setText(next);
    const v = toSeconds(next);
    const valid = Object.keys(validate(v.s, v.e, dur)).length === 0;
    onValidity?.(valid);
    if (valid) onChange(v.s, v.e);
  };

  const type = (which: keyof Text, raw: string) => {
    const masked = maskTime(raw);
    if (masked !== null) commit({ ...text, [which]: masked }); // null = 5th digit → ignore keystroke
  };
  // On leaving the field, tidy overflowing seconds: "01:95" → "02:35".
  const tidy = (which: keyof Text) => {
    const sec = timeToSec(text[which]);
    if (sec != null) commit({ ...text, [which]: mmssPad(sec) });
  };
  const fromPlayhead = (which: keyof Text) => commit({ ...text, [which]: mmssPad(Math.floor(audio.current?.currentTime ?? 0)) });

  // Length known → re-check what is already typed (e.g. an end past the song's end).
  const onMeta = () => {
    const d = audio.current?.duration;
    if (!d || !Number.isFinite(d)) return;
    const dur = Math.floor(d);
    setDuration(dur);
    commit(text, dur);
  };

  const preview = () => {
    const a = audio.current;
    if (!a || !ok) return;
    a.currentTime = s;
    setPreviewing(true);
    void a.play().catch(() => setPreviewing(false));
  };
  // Stop the preview at the segment end.
  const onTime = () => {
    const a = audio.current;
    if (previewing && a && e != null && a.currentTime >= e) {
      a.pause();
      setPreviewing(false);
    }
  };

  const input = (which: keyof Text, label: string, placeholder: string) => {
    const error = errors[which];
    const id = `seg-${which}-err`;
    return (
      <label className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs text-[#6E6268]">{label}</span>
        <input
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? id : undefined}
          className="field min-h-11 tabular-nums aria-invalid:border-[#B42318]"
          value={text[which]}
          onChange={(ev) => type(which, ev.target.value)}
          onBlur={() => tidy(which)}
        />
        {error && <span id={id} role="alert" className="text-xs font-semibold text-[#B42318]">{error}</span>}
        <button type="button" onClick={() => fromPlayhead(which)} className="min-h-10 cursor-pointer rounded-xl border border-adm-line bg-white text-xs font-semibold text-adm">
          📍 ໃຊ້ເວລາທີ່ກຳລັງຫຼິ້ນ
        </button>
      </label>
    );
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-adm-soft/60 p-3">
      <audio ref={audio} src={url} controls preload="metadata" onLoadedMetadata={onMeta} onTimeUpdate={onTime} onPause={() => setPreviewing(false)} className="w-full" />
      {duration && <span className="text-xs text-[#6E6268]">ເພງຍາວ {mmssPad(duration)}</span>}
      <div className="flex items-start gap-2.5">
        {input("start", "ຈຸດເລີ່ມ (ນາທີ:ວິນາທີ)", "00:00")}
        {input("end", "ຈຸດຈົບ (ວ່າງ = ຈົນຈົບເພງ)", "ຈົບ")}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" disabled={!ok} onClick={preview} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-adm px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
          <Icon name="play" size={14} />
          ຟັງທ່ອນນີ້
        </button>
        <span className="text-xs text-[#6E6268] tabular-nums">{mmssPad(s)} – {e == null ? "ຈົບ" : mmssPad(e)}</span>
      </div>
    </div>
  );
}
