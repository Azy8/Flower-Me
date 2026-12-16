import { cx, TAG_LABEL } from "@/lib/format";
import type { ProductTag } from "@/lib/types";

/** The product's labels (ຂາຍດີ, ແນະນຳ …) as accent pills, in a fixed order. Renders nothing without labels. */
export function TagBadges({ tags, className, size = "sm" }: { tags: ProductTag[]; className?: string; size?: "xs" | "sm" | "md" }) {
  if (!tags.length) return null;
  const ordered = (Object.keys(TAG_LABEL) as ProductTag[]).filter((t) => tags.includes(t));
  const pill = { xs: "px-2.5 py-0.5 text-[11px]", sm: "px-2.5 py-0.5 text-xs", md: "px-3 py-1 text-[13px]" }[size];
  return (
    <span className={cx("flex flex-wrap gap-1", className)}>
      {ordered.map((t) => (
        <span key={t} className={cx("rounded-full bg-accent font-semibold whitespace-nowrap text-on-accent", pill)}>
          {TAG_LABEL[t]}
        </span>
      ))}
    </span>
  );
}
