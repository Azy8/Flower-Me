import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";
import { theme as getTheme, themeVars } from "@/lib/themes";
import type { Product, PublicShop } from "@/lib/types";
import { Catalog } from "./Catalog";
import { ContactButtons } from "./ContactButtons";
import { ProductImage } from "./ProductImage";
import { ProductLink, ProductModalProvider } from "./ProductModal";
import { ScrollTop } from "./ScrollTop";

type Theme = ReturnType<typeof getTheme>;

export const DEFAULT_HEADLINE = "ເບິ່ງແບບດອກໄມ້ທີ່ຮ້ານມີ ເລືອກແລ້ວທັກຮ້ານໄດ້ເລີຍ";
const SUBLINE = "ກົດທີ່ຮູບເພື່ອເບິ່ງລາຍລະອຽດ ແລ້ວສົ່ງຊື່ແບບໃຫ້ຮ້ານໄດ້ເລີຍ";
const STEPS = [
  ["01", "ເລືອກແບບ", "ເບິ່ງແບບໃນໜ້ານີ້ ແລ້ວກົດຮູບເພື່ອເບິ່ງລາຍລະອຽດ"],
  ["02", "ທັກຮ້ານ", "ສົ່ງຊື່ແບບທີ່ຖືກໃຈຜ່ານ WhatsApp ຫຼື ໂທຫາຮ້ານ"],
  ["03", "ຮັບດອກໄມ້", "ຮັບທີ່ຮ້ານ ຫຼື ໃຫ້ຮ້ານຈັດສົ່ງຕາມທີ່ຕົກລົງກັນ"],
];

/** Accent button that stays visible when the hero itself is the accent color. */
const accentBtn = (t: Theme) => (t.hero === t.accent ? "bg-on-accent text-accent" : "bg-accent text-on-accent");

/**
 * Customer storefront. Pure render (no data fetching), so it is reused for
 * live theme previews in the admin theme picker.
 */
export function Storefront({ shop, preview = false }: { shop: PublicShop; preview?: boolean }) {
  const t = getTheme(shop.theme);
  // Featured strip = only products the owner tagged "ແນະນຳ" (RECOMMENDED), newest first (API order).
  const featured = shop.products.filter((p) => p.tag === "RECOMMENDED").slice(0, 10);
  // Hero cover (editorial theme only): the newest recommended product, else the newest product.
  const cover = featured[0] ?? shop.products[0];

  return (
    <div style={themeVars(t)} className="@container min-h-dvh bg-bg text-ink">
      {/* Product cards open a detail modal instead of navigating (inside the themed div → themed colors). */}
      <ProductModalProvider shop={shop} arch={t.arch}>
        <ShopHeader shop={shop} t={t} />
        <Hero shop={shop} t={t} cover={cover} />
        {featured.length >= 3 && <Featured items={featured} t={t} />}
        <Catalog products={shop.products} categories={shop.categories} layout={t.layout} />
        {t.layout === "magazine" && <OrderSteps />}
        <Contact shop={shop} t={t} />
        {!preview && <ScrollTop />}
      </ProductModalProvider>
    </div>
  );
}

function ShopHeader({ shop, t }: { shop: PublicShop; t: Theme }) {
  const L = t.layout;
  const market = L === "market";
  const stacked = (t.center && L !== "gallery") || L === "magazine";
  return (
    <div className={cx(market && "bg-accent text-on-accent", L === "magazine" && "border-b border-line")}>
      <header className={cx("mx-auto flex max-w-6xl gap-3 px-4 pt-4 pb-3", stacked ? "flex-col items-center text-center" : "items-center justify-between")}>
        <div className={cx("flex items-center gap-2.5", stacked && L !== "magazine" && "flex-col")}>
          {/* Shop logo when uploaded; otherwise the default leaf badge (the gallery theme shows the name only). */}
          {shop.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logoUrl} alt="" className={cx("size-11 flex-none bg-white object-cover", t.arch ? "rounded-[22px_22px_8px_8px]" : "rounded-[14px]")} />
          ) : (
            L !== "gallery" && (
              <div className={cx("grid size-11 flex-none place-items-center", t.arch ? "rounded-[22px_22px_8px_8px]" : "rounded-[14px]", market ? "bg-on-accent text-accent" : "bg-accent text-on-accent")}>
                <Icon name="leaf" size={22} />
              </div>
            )
          )}
          <div>
            <div className={cx("font-head leading-tight font-bold", L === "gallery" ? "text-[26px]" : "text-[22px]")}>{shop.name}</div>
            {shop.tagline && <div className={cx("mt-0.5 text-xs opacity-90", !market && "text-muted")}>{shop.tagline}</div>}
          </div>
        </div>
        <div className="flex gap-2">
          <a href="#contact" aria-label="ໂທຫາຮ້ານ" className={cx("grid size-11 place-items-center rounded-full border-2", market ? "border-white/60" : "border-line")}>
            <Icon name="phone" />
          </a>
          <a href="#contact" aria-label="ທັກຮ້ານ" className={cx("grid size-11 place-items-center rounded-full", market ? "bg-on-accent text-accent" : "bg-accent text-on-accent")}>
            <Icon name="chat" />
          </a>
        </div>
      </header>
    </div>
  );
}

function Hero({ shop, t, cover }: { shop: PublicShop; t: Theme; cover?: Product }) {
  const title = shop.headline || DEFAULT_HEADLINE;
  const cta = cx("inline-flex min-h-12 items-center px-6 text-[15px] font-bold", t.arch ? "rounded-full" : "rounded-[14px]", accentBtn(t));

  switch (t.layout) {
    case "editorial":
      return (
        <section className="mx-auto max-w-2xl px-5 pt-6 pb-2.5 @3xl:grid @3xl:max-w-6xl @3xl:grid-cols-[1.2fr_1fr] @3xl:items-center @3xl:gap-12">
          <div>
            <div className="tracking-[.1em] text-muted">01</div>
            <h1 className="mt-1.5 font-head text-[56px] leading-[1.05] font-bold @3xl:text-[88px]">
              ແບບດອກໄມ້
              <br />
              <span className="ml-[34px]">ຂອງຮ້ານ</span>
            </h1>
            <p className="mt-3.5 mb-4.5 max-w-[420px] text-[15px] leading-[1.7] text-muted">{shop.headline || SUBLINE}</p>
            <a href="#list" className={cta}>ເບິ່ງແບບທັງໝົດ</a>
          </div>
          {cover && (
            <div className="relative mx-auto mt-6.5 aspect-[3/4] w-[84%] overflow-hidden rounded-t-full rounded-b-[18px] bg-art">
              <ProductImage product={cover} />
            </div>
          )}
        </section>
      );
    case "market":
      return (
        <section className="mx-auto max-w-6xl px-4 pt-3.5">
          <div className="rounded-2xl bg-hero px-4.5 pt-4.5 pb-5 text-on-hero">
            <h1 className="font-head text-2xl leading-snug font-bold @3xl:text-3xl">{title}</h1>
            <p className="mt-1 text-sm opacity-90">{SUBLINE}</p>
          </div>
        </section>
      );
    case "gallery":
      return (
        <section className="mx-auto max-w-3xl px-5 pt-7.5 pb-2 text-center">
          <h1 className="font-head text-[44px] leading-[1.2] tracking-[-0.01em] @3xl:text-6xl">{shop.headline || "ດອກໄມ້ທີ່ເວົ້າແທນໃຈທ່ານ"}</h1>
          <p className="mx-auto mt-2.5 mb-4.5 max-w-[520px] text-[15px] leading-[1.7] opacity-90">ຊໍ່ດອກໄມ້ຈັດດ້ວຍມື ເລືອກແບບທີ່ຖືກໃຈ ແລ້ວທັກຮ້ານໄດ້ເລີຍ</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <a href="#contact" className="inline-flex min-h-12 items-center rounded-xl bg-ink px-6 font-semibold text-bg">ທັກຮ້ານ</a>
            <a href="#list" className="inline-flex min-h-12 items-center rounded-xl border-2 border-ink px-6 font-semibold">ເບິ່ງແບບທັງໝົດ</a>
          </div>
        </section>
      );
    default: {
      const flush = t.wave || t.hero === t.bg || t.layout === "magazine";
      return (
        <section
          className={cx("mt-1 bg-hero text-on-hero", !flush && "mx-4 rounded-[22px]")}
          style={t.wave ? { borderRadius: "0 0 50% 50% / 0 0 36px 36px" } : undefined}
        >
          <div className={cx("mx-auto max-w-6xl px-5.5 pt-7.5 pb-8.5", t.center && "text-center")}>
            <h1 className={cx("max-w-[640px] font-head text-[30px] leading-[1.35] font-bold @3xl:text-[44px]", t.center && "mx-auto")}>{title}</h1>
            <p className={cx("mt-2.5 mb-4.5 max-w-[520px] text-[15px] leading-[1.7] opacity-90", t.center && "mx-auto")}>{SUBLINE}</p>
            <a href="#list" className={cta}>ເບິ່ງແບບດອກໄມ້</a>
          </div>
        </section>
      );
    }
  }
}

/** Cards per half of the track: enough to be wider than any screen (16 × ~180px ≈ 2900px). */
const MIN_PER_HALF = 16;
/** Seconds per card, so the speed stays the same whatever the number of cards. */
const SEC_PER_CARD = 3;

/**
 * Auto-scrolling featured strip. The track holds two identical halves and slides by exactly -50%,
 * so the end joins the start seamlessly. With few products (e.g. 3) the same products are repeated
 * inside each half until it is wider than the screen; otherwise a gap would show before the loop restarts.
 */
function Featured({ items, t }: { items: Product[]; t: Theme }) {
  const reps = Math.ceil(MIN_PER_HALF / items.length);
  const half = Array.from({ length: reps }, (_, r) => items.map((p) => ({ p, r }))).flat();
  const gallery = t.layout === "gallery";
  const card = cx(
    "relative block flex-none overflow-hidden bg-art",
    gallery ? "h-[250px] w-[180px] rounded-[26px]" : "h-[224px] w-[164px]",
    t.arch ? "rounded-t-full rounded-b-2xl" : !gallery && "rounded-[calc(var(--t-radius)+4px)]",
  );
  // Only the very first set is real for screen readers / keyboard; every repeat is decorative.
  // gap via margin (not flex gap) so both halves are exactly the same width → no jump at the loop point.
  const row = (copy: boolean) => (
    <div aria-hidden={copy || undefined} className="flex">
      {half.map(({ p, r }) => {
        const repeat = copy || r > 0;
        return (
          <ProductLink
            key={`${r}-${p.id}`}
            product={p}
            aria-label={p.name}
            tabIndex={repeat ? -1 : undefined}
            aria-hidden={repeat || undefined}
            className={cx(card, "ml-3.5", repeat && "marquee-copy")}
          >
            <ProductImage product={p} />
          </ProductLink>
        );
      })}
    </div>
  );
  return (
    <section aria-label="ແບບເດັ່ນຂອງຮ້ານ" className="marquee overflow-hidden pt-4 pb-2">
      <div className="marquee-track flex w-max" style={{ animationDuration: `${half.length * SEC_PER_CARD}s` }}>
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

function OrderSteps() {
  return (
    <section className="mx-auto mt-6.5 max-w-6xl px-4">
      <h2 className="font-head text-2xl font-bold">ຂັ້ນຕອນການສັ່ງ</h2>
      <div className="mt-3 grid gap-4 @3xl:grid-cols-3">
        {STEPS.map(([n, title, desc]) => (
          <div key={n} className="border-t-2 border-accent-text pt-2.5">
            <div className="font-head text-[26px] font-bold text-accent-text">{n}</div>
            <div className="mt-0.5 font-semibold">{title}</div>
            <div className="mt-0.5 text-sm leading-[1.7] text-muted">{desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Contact({ shop, t }: { shop: PublicShop; t: Theme }) {
  const plain = t.hero === t.bg;
  const info = [shop.address, shop.hours].filter(Boolean).join(" · ");
  return (
    <section id="contact" className="mx-auto mt-7 max-w-6xl px-4 pb-9">
      <div className={cx("rounded-[calc(var(--t-radius)+6px)] border border-line px-5 py-5.5", plain ? "bg-art" : "bg-hero text-on-hero")}>
        <h2 className="font-head text-[22px] font-bold">ສັ່ງຊື້ ຫຼື ສອບຖາມ</h2>
        <p className="mt-1 text-sm opacity-90">ເລືອກແບບທີ່ມັກ ແລ້ວສົ່ງຊື່ແບບມາໃຫ້ຮ້ານທາງຊ່ອງທາງລຸ່ມນີ້</p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <ContactButtons
            contacts={shop}
            message={`ສະບາຍດີ ${shop.name} ສົນໃຈສັ່ງດອກໄມ້`}
            mainClass={cx("rounded-full text-sm", accentBtn(t))}
            ghostClass="rounded-full border-2 border-current text-sm"
          />
        </div>
        {info && <p className="mt-3 text-sm leading-[1.7] opacity-90">{info}</p>}
      </div>
      <p className="mt-4.5 text-center text-xs text-muted">© {shop.name}</p>
    </section>
  );
}
