import { cx } from "@/lib/format";

/** One shimmering placeholder block (style: .skeleton in globals.css). */
export function Bone({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("skeleton block", className)} />;
}

/**
 * Placeholder for a list while its first page loads: same shape as the real rows
 * (thumbnail, title, sub-line, status pill), so nothing jumps when the data arrives.
 */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" className="overflow-hidden rounded-2xl border border-adm-line bg-white">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-adm-line px-3 py-2.5 last:border-0">
          <Bone className="size-11 flex-none rounded-xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {/* varied widths look like real titles */}
            <Bone className={cx("h-3.5 rounded-full", ["w-3/5", "w-2/5", "w-1/2"][i % 3])} />
            <Bone className="h-2.5 w-20 rounded-full" />
          </div>
          <Bone className="h-5 w-11 flex-none rounded-full" />
        </div>
      ))}
      <span className="sr-only">ກຳລັງໂຫຼດ…</span>
    </div>
  );
}

/** Placeholder for the card edit page: QR panel + form fields, same layout as <CardForm>. */
export function CardFormSkeleton() {
  const field = (h = "h-[50px]") => (
    <div className="flex flex-col gap-2">
      <Bone className="h-3 w-28 rounded-full" />
      <Bone className={cx(h, "w-full rounded-xl")} />
    </div>
  );
  return (
    <div role="status" className="grid gap-4 px-4 pt-4 pb-10 md:grid-cols-[260px_1fr] md:items-start">
      <div className="panel items-center">
        <Bone className="size-44 rounded-2xl" />
        <Bone className="h-11 w-full rounded-full" />
      </div>
      <div className="panel gap-4">
        {field()}
        {field("h-36")}
        <div className="flex gap-2.5">
          {[0, 1, 2].map((i) => <Bone key={i} className="size-[84px] rounded-[14px]" />)}
        </div>
        {field()}
        {field()}
        <Bone className="h-[50px] w-full rounded-full" />
      </div>
      <span className="sr-only">ກຳລັງໂຫຼດ…</span>
    </div>
  );
}
