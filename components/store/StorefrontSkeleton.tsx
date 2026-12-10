/**
 * Shown while a storefront's data loads (Suspense fallback). The shop's theme isn't known yet,
 * so it uses neutral warm tones; the layout mirrors the real page (header, hero, product grid).
 */
export function StorefrontSkeleton() {
  const bone = "shop-skeleton block";
  return (
    <div role="status" className="@container min-h-dvh bg-[#FBF7F2]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <span className={`${bone} size-11 rounded-[14px]`} />
          <div className="flex flex-col gap-1.5">
            <span className={`${bone} h-4 w-32 rounded-full`} />
            <span className={`${bone} h-2.5 w-24 rounded-full`} />
          </div>
        </div>
        <div className="flex gap-2">
          <span className={`${bone} size-11 rounded-full`} />
          <span className={`${bone} size-11 rounded-full`} />
        </div>
      </div>

      <div className="mx-4 mt-1">
        <div className={`${bone} mx-auto h-48 max-w-6xl rounded-[22px] @3xl:h-64`} />
      </div>

      <div className="mx-auto mt-6 grid max-w-6xl grid-cols-2 gap-3.5 px-4 @3xl:grid-cols-3 @5xl:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <span className={`${bone} aspect-[4/5] rounded-2xl`} />
            <span className={`${bone} h-3.5 w-3/4 rounded-full`} />
            <span className={`${bone} h-3.5 w-1/3 rounded-full`} />
          </div>
        ))}
      </div>
      <span className="sr-only">ກຳລັງໂຫຼດ…</span>
    </div>
  );
}
