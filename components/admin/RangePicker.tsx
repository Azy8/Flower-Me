"use client";

import { cx } from "@/lib/format";
import { todayIso } from "@/lib/schemas";

export type Range = { preset: Preset; from: string; to: string };
type Preset = "today" | "month" | "lastMonth" | "custom";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Date range for a preset, in the device's local time. */
export function presetRange(preset: Exclude<Preset, "custom">): Range {
  const now = new Date();
  if (preset === "today") return { preset, from: todayIso(), to: todayIso() };
  const offset = preset === "month" ? 0 : -1;
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0); // day 0 = last day of previous month
  return { preset, from: iso(first), to: iso(last) };
}

const PRESETS: [Exclude<Preset, "custom">, string][] = [
  ["today", "ມື້ນີ້"],
  ["month", "ເດືອນນີ້"],
  ["lastMonth", "ເດືອນແລ້ວ"],
];

const pill = (on: boolean) =>
  cx("min-h-11 flex-none cursor-pointer whitespace-nowrap rounded-full border-2 px-4 text-sm font-bold", on ? "border-adm bg-adm text-white" : "border-adm-line bg-white");

/** Period chips + "custom" with two date inputs. */
export function RangePicker({ value, onChange, presets = PRESETS.map(([p]) => p) }: { value: Range; onChange: (r: Range) => void; presets?: Exclude<Preset, "custom">[] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {PRESETS.filter(([p]) => presets.includes(p)).map(([p, label]) => (
          <button key={p} type="button" className={pill(value.preset === p)} onClick={() => onChange(presetRange(p))}>{label}</button>
        ))}
        <button type="button" className={pill(value.preset === "custom")} onClick={() => onChange({ ...value, preset: "custom" })}>ເລືອກວັນທີ</button>
      </div>
      {value.preset === "custom" && (
        <div className="flex items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">ຈາກວັນທີ</span>
            <input type="date" className="field" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} />
          </label>
          <span className="text-[#6E6268]">–</span>
          <label className="min-w-0 flex-1">
            <span className="sr-only">ຫາວັນທີ</span>
            <input type="date" className="field" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

/** "2026-12-10" → "10.12.2026" (no time-zone shift: the string is split, not parsed as a Date). */
export const fmtDay = (d: string) => d.split("-").reverse().join(".");
