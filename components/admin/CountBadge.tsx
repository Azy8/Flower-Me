import { cx } from "@/lib/format";

/** Small red counter (orders waiting): on the sale page tab and the admin's "ໜ້າຂາຍ" button. */
export function CountBadge({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-label={`${n} ລໍຖ້າ`} className={cx("grid min-w-5 place-items-center rounded-full bg-[#D92D20] px-1.5 text-[11px] leading-5 font-bold text-white", className)}>
      {n > 99 ? "99+" : n}
    </span>
  );
}
