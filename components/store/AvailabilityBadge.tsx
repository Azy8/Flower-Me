import { AVAILABILITY_LABEL, cx } from "@/lib/format";
import type { Availability } from "@/lib/types";

// Fixed meaning colors (green = ready now, amber = made to order), readable on every shop theme.
const STYLE: Record<Availability, string> = {
  READY: "bg-[#E3F4EA] text-[#14633A]",
  ORDER: "bg-[#FFF1D6] text-[#7A4B00]",
};
const DOT: Record<Availability, string> = { READY: "bg-[#1E9E5A]", ORDER: "bg-[#E0961F]" };

/** "ພ້ອມສົ່ງ" / "ອໍເດີ" pill. Renders nothing when the owner didn't set it. */
export function AvailabilityBadge({ value, className }: { value: Availability | null | undefined; className?: string }) {
  if (!value) return null;
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm", STYLE[value], className)}>
      <span aria-hidden="true" className={cx("size-1.5 rounded-full", DOT[value])} />
      {AVAILABILITY_LABEL[value]}
    </span>
  );
}
