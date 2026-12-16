import type { Product } from "@/lib/types";

// Placeholder bouquet (from the design) for products without a photo; palette varies per product.
const PALETTES = [
  ["#D9344F", "#F4778E", "#9A1D38", "#D4B48A"],
  ["#F28BB0", "#FDD0E0", "#C0527B", "#F7F2EA"],
  ["#F5C43A", "#FFEB9A", "#8A5A12", "#7FA58A"],
  ["#8C6BD1", "#CDB5F6", "#58399C", "#EDEAF5"],
  ["#F28BB0", "#FFEB9A", "#C0527B", "#C9A36E"],
];
const BLOOMS: [x: number, y: number, r: number][] = [[100, 52, 17], [58, 72, 15], [142, 72, 15], [76, 104, 16], [124, 104, 16]];

function Bouquet({ seed }: { seed: number }) {
  const [c1, c2, c3, wrap] = PALETTES[seed % PALETTES.length];
  return (
    <svg viewBox="0 0 200 220" className="mx-auto block h-full w-auto max-w-[84%] py-[6%]" aria-hidden="true">
      {[[62, 92, -35], [138, 92, 35], [100, 34, 90], [44, 64, -55], [156, 64, 55]].map(([x, y, r]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx="22" ry="8" fill="#5A9A4A" transform={`rotate(${r} ${x} ${y})`} />
      ))}
      <path d="M100 150 L100 60 M100 150 L58 74 M100 150 L142 74 M100 150 L76 106 M100 150 L124 106" stroke="#4D7A3A" strokeWidth="4" strokeLinecap="round" fill="none" />
      {BLOOMS.map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r={r} fill={i % 2 ? c2 : c1} stroke={c3} strokeOpacity=".4" />
          <circle r={r * 0.62} fill={i % 2 ? c1 : c2} />
          <circle r={r * 0.22} fill={c3} />
        </g>
      ))}
      <path d="M50 120 Q100 104 150 120 L118 212 Q100 218 82 212 Z" fill={wrap} stroke="#2B1B23" strokeOpacity=".15" />
      <path d="M72 162 Q100 170 128 162 L125 175 Q100 183 75 175 Z" fill="#FFFFFF" opacity=".92" />
    </svg>
  );
}

/**
 * Fills its (sized, relative) parent: photo, or the bouquet placeholder.
 * fit="cover" (cards): cropped to fill, slight zoom on hover.
 * fit="contain" (product detail): nearly the whole photo, zoomed in just a little (12%) so it fills more
 *   of the frame; a blurred copy fills what is left at the sides.
 */
export function ProductImage({ product, index = 0, alt = "", fit = "cover" }: { product: Pick<Product, "id" | "images">; index?: number; alt?: string; fit?: "cover" | "contain" }) {
  const src = product.images[index];
  if (src && fit === "contain")
    return (
      <>
        <span aria-hidden="true" className="shop-skeleton absolute inset-0" />
        {/* Both layers are scaled up: the clip keeps them inside this slide. */}
        <span className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative backdrop of the same photo */}
          <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />
          {/* eslint-disable-next-line @next/next/no-img-element -- images are pre-optimized WebP from our upload pipeline */}
          <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 size-full scale-[1.12] object-contain" />
        </span>
      </>
    );
  // ZOOM: grows slightly when the parent card (class "group") is hovered; motion-safe = off for reduced motion.
  const zoom = "transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.06]";
  return src ? (
    <>
      {/* Skeleton: shimmer sits behind the photo; once the photo loads it covers it (CSS only, no JS). */}
      <span aria-hidden="true" className="shop-skeleton absolute inset-0" />
      {/* eslint-disable-next-line @next/next/no-img-element -- images are pre-optimized WebP from our upload pipeline */}
      <img src={src} alt={alt} loading="lazy" decoding="async" className={`absolute inset-0 size-full object-cover ${zoom}`} />
    </>
  ) : (
    <div className={`absolute inset-0 ${zoom}`}>
      <Bouquet seed={product.id} />
    </div>
  );
}
