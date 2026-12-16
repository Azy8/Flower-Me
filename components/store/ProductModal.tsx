"use client";

import { createContext, use, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { AvailabilityBadge } from "@/components/store/AvailabilityBadge";
import { cx, kip } from "@/lib/format";
import { productPath, siteUrl } from "@/lib/site";
import type { Product, PublicShop } from "@/lib/types";
import { ContactButtons } from "./ContactButtons";
import { ProductImage } from "./ProductImage";
import { TagBadges } from "./TagBadges";

const OpenProduct = createContext<((p: Product) => void) | null>(null);

/** Holds which product is open; renders the dialog. Wraps the storefront (inside the themed element, so it inherits the theme colors). */
export function ProductModalProvider({ shop, arch, children }: { shop: PublicShop; arch?: boolean; children: ReactNode }) {
  const [product, setProduct] = useState<Product | null>(null);
  return (
    <OpenProduct value={setProduct}>
      {children}
      {product && <ProductDialog key={product.id} shop={shop} product={product} arch={arch} onClose={() => setProduct(null)} />}
    </OpenProduct>
  );
}

/**
 * A real link to /p?id=<id> that opens the modal on a normal click.
 * Ctrl/Cmd/middle-click (new tab), shared links and no-JS still get the full product page.
 */
export function ProductLink({ product, className, children, ...rest }: { product: Product; className?: string; children: ReactNode; "aria-label"?: string; tabIndex?: number }) {
  const open = use(OpenProduct);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(product);
  };
  return (
    <a href={productPath(product.id)} onClick={onClick} className={className} {...rest}>
      {children}
    </a>
  );
}

/** Native <dialog>: focus trap, Esc to close and top-layer stacking come from the browser. */
function ProductDialog({ shop, product: p, arch, onClose }: { shop: PublicShop; product: Product; arch?: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const category = shop.categories.find((c) => c.id === p.categoryId)?.name;
  const slides = Math.max(p.images.length, 1);
  // Pre-typed WhatsApp/LINE message: the shop instantly knows which design the customer wants.
  const message = `ສະບາຍດີ ສົນໃຈ "${p.name}" (${kip(p.price)})\n${siteUrl(productPath(p.id))}`;
  // Prep time only matters for made-to-order products (a ready one is handed over right away).
  const rows = [["ຂະໜາດຊໍ່", p.size], ["ເວລາທີ່ໃຊ້ຈັດ", p.availability === "ORDER" ? p.prepTime : null]].filter(([, v]) => v);
  const round = arch ? "rounded-full" : "rounded-[14px]";

  return (
    <dialog
      ref={ref}
      aria-label={p.name}
      onClose={onClose}
      // Click on the dimmed backdrop (= the <dialog> itself, outside the card) closes it.
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-auto max-h-[94dvh] w-[min(512px,94vw)] overflow-hidden rounded-[28px] border-0 bg-card p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] open:flex open:flex-col open:animate-card-pop"
    >
      <div className="relative flex-none bg-art">
        <div
          className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar"
          aria-label={`ຮູບ ${p.name}`}
          onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {Array.from({ length: slides }, (_, i) => (
            <div key={i} className="relative aspect-[4/5] max-h-[52dvh] w-full flex-none snap-center">
              <ProductImage product={p} index={i} alt={i === 0 ? p.name : ""} fit="contain" />
            </div>
          ))}
        </div>
        <TagBadges tags={p.tags} size="md" className="absolute top-3.5 right-16 left-3.5" />
        <button type="button" onClick={() => ref.current?.close()} aria-label="ປິດ" className="absolute top-3 right-3 grid size-11 cursor-pointer place-items-center rounded-full bg-card/95 shadow-md">
          <Icon name="close" />
        </button>
        {slides > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {Array.from({ length: slides }, (_, i) => (
              <span key={i} className={cx("h-1.5 rounded-full bg-white shadow transition-all", i === slide ? "w-5" : "w-1.5 opacity-60")} />
            ))}
          </div>
        )}
      </div>

      {/* Details scroll; the contact bar below stays visible. */}
      <div className="min-h-0 flex-auto overflow-y-auto px-5 pt-4 pb-3">
        {category && <div className="text-[13px] text-muted">{category}</div>}
        <AvailabilityBadge value={p.availability} className="mt-1 text-[13px]" />
        <div className="mt-0.5 flex items-baseline justify-between gap-3">
          <h2 className="font-head text-[22px] leading-[1.3] font-bold">{p.name}</h2>
          <div className="text-xl font-bold whitespace-nowrap text-accent-text">{kip(p.price)}</div>
        </div>
        {p.description && <p className="mt-2 text-[15px] leading-[1.7] whitespace-pre-line text-muted">{p.description}</p>}
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b border-line py-2.5 text-[15px] last:border-0">
            <span className="text-muted">{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>

      <div className="flex-none border-t border-line px-4 pt-3 pb-4">
        <p className="text-center text-[13px] text-muted">ບອກຮ້ານວ່າສົນໃຈ &quot;{p.name}&quot;</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          <ContactButtons
            contacts={{ ...shop, tiktok: null, mapUrl: null }}
            message={message}
            mainClass={cx("flex-1 bg-accent text-base font-bold text-on-accent", round)}
            ghostClass={cx("min-w-24 flex-1 border-2 border-ink", round)}
          />
        </div>
      </div>
    </dialog>
  );
}
