"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { LoadFailed } from "@/components/store/LoadFailed";
import NotFound from "@/app/not-found";
import { Loading } from "@/components/Loading";
import { Icon } from "@/components/icons";
import { ContactButtons } from "@/components/store/ContactButtons";
import { ProductImage } from "@/components/store/ProductImage";
import { AvailabilityBadge } from "@/components/store/AvailabilityBadge";
import { TagBadges } from "@/components/store/TagBadges";
import { cx, kip } from "@/lib/format";
import { productPath, siteUrl } from "@/lib/site";
import { useStorefront, useTabIcon } from "@/lib/store";
import { theme, themeVars } from "@/lib/themes";

/** /p?id=<id>: full product page (shared links, new tabs). Reuses the storefront data: no extra request. */
export function ProductView() {
  const id = Number(useSearchParams().get("id"));
  const { data: shop, error } = useStorefront();
  const p = shop?.products.find((x) => x.id === id);
  useTabIcon(shop?.logoUrl);
  useEffect(() => {
    if (shop && p) document.title = `${p.name} · ${shop.name}`;
  }, [shop, p]);

  if (error) return <LoadFailed />;
  if (!shop) return <Loading />;
  if (!p) return <NotFound />;

  const t = theme(shop.theme);
  const category = shop.categories.find((c) => c.id === p.categoryId)?.name;
  const slides = Math.max(p.images.length, 1);
  // Pre-typed WhatsApp/LINE message: the shop instantly knows which design the customer wants.
  const message = `ສະບາຍດີ ສົນໃຈ "${p.name}" (${kip(p.price)})\n${siteUrl(productPath(p.id))}`;
  // Prep time only matters for made-to-order products (a ready one is handed over right away).
  const rows = [["ຂະໜາດຊໍ່", p.size], ["ເວລາທີ່ໃຊ້ຈັດ", p.availability === "ORDER" ? p.prepTime : null]].filter(([, v]) => v);

  return (
    <div style={themeVars(t)} className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto max-w-6xl md:grid md:grid-cols-[1.05fr_1fr] md:items-center md:gap-12 md:px-10 md:py-8">
        <div className={cx("relative overflow-hidden bg-art", t.arch ? "mx-3 mt-3 rounded-t-full rounded-b-3xl" : "md:rounded-shop")}>
          <div className="flex snap-x snap-mandatory overflow-x-auto" aria-label={`ຮູບ ${p.name}`}>
            {Array.from({ length: slides }, (_, i) => (
              <div key={i} className="relative aspect-[4/5] w-full flex-none snap-center">
                <ProductImage product={p} index={i} alt={i === 0 ? p.name : ""} fit="contain" />
              </div>
            ))}
          </div>
          <Link href="/" aria-label="ກັບໄປເບິ່ງແບບທັງໝົດ" className="absolute top-3.5 left-3.5 grid size-11 place-items-center rounded-full border border-line bg-card">
            <Icon name="back" size={22} />
          </Link>
          <TagBadges tags={p.tags} size="md" className="absolute top-6 right-4 left-18 justify-end" />
          {slides > 1 && <span className="absolute right-4 bottom-4 rounded-full bg-black/55 px-2.5 py-0.5 text-xs text-white">{slides} ຮູບ · ເລື່ອນເບິ່ງ</span>}
        </div>

        <div className="px-5 pt-4.5 pb-44 md:p-0">
          {category && <div className="text-[13px] text-muted">{category}</div>}
          <AvailabilityBadge value={p.availability} className="mt-1 text-[13px]" />
          <div className="mt-0.5 flex items-baseline justify-between gap-3 md:block">
            <h1 className="font-head text-[26px] leading-[1.3] font-bold md:text-4xl">{p.name}</h1>
            <div className="text-[22px] font-bold whitespace-nowrap text-accent-text md:mt-2 md:text-2xl">{kip(p.price)}</div>
          </div>
          {p.description && <p className="mt-2.5 mb-1.5 text-[15px] leading-[1.7] whitespace-pre-line text-muted">{p.description}</p>}
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 border-b border-line py-3 text-[15px]">
              <span className="text-muted">{label}</span>
              <b>{value}</b>
            </div>
          ))}

          {/* Mobile: sticky action bar. Desktop: inline under the details. */}
          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card px-4 pt-3 pb-6 md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
            <p className="text-center text-[13px] text-muted md:text-left">ບອກຮ້ານວ່າສົນໃຈ &quot;{p.name}&quot;</p>
            <div className="mt-2 flex flex-wrap gap-2.5">
              <ContactButtons
                contacts={{ ...shop, tiktok: null }}
                message={message}
                mainClass={cx("flex-1 bg-accent text-base font-bold text-on-accent", t.arch ? "rounded-full" : "rounded-[14px]")}
                ghostClass={cx("min-w-24 border-2 border-ink", t.arch ? "rounded-full" : "rounded-[14px]")}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
