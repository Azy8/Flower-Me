"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { CountBadge } from "@/components/admin/CountBadge";
import { Loading } from "@/components/Loading";
import { cx } from "@/lib/format";
import { QueryProvider } from "@/lib/query/provider";
import { usePendingOrders } from "@/lib/query/sales";
import { signOut, useMe, useStats } from "@/lib/query/shop";
import { adminVars } from "@/lib/themes";
import type { Stats } from "@/lib/types";

/**
 * Admin frame. Data lives in the TanStack Query cache (lib/query/*), not in a context here:
 * each page asks for exactly what it shows (one page of products, one card…) and the cache
 * shares/dedupes requests between components.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <Frame>{children}</Frame>
    </QueryProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const me = useMe();
  // Before the session is known show only the loader (also what the server prerenders: queries don't run there).
  if (me.isPending) return <Loading />;
  if (me.isError) return <div className="grid min-h-dvh place-items-center text-[#6E6268]">ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ ກວດສອບອິນເຕີເນັດແລ້ວລອງໃໝ່</div>;

  return (
    <div style={adminVars(me.data.shop.adminColor, me.data.shop.adminHue)} className="min-h-dvh bg-adm-bg text-[#2B2226]">
      <div className="mx-auto min-h-dvh max-w-3xl md:border-x md:border-adm-line">
        <TabIcon url={me.data.shop.logoUrl} />
        <AdminHeader name={me.data.shop.name} email={me.data.email} logoUrl={me.data.shop.logoUrl} />
        {children}
      </div>
    </div>
  );
}

const ICON_LINKS = 'link[rel="icon"], link[rel="apple-touch-icon"]';

/**
 * Browser tab icon = shop logo while in the admin (the admin is client-rendered, so its metadata
 * can't know the shop). Next re-renders the <head> metadata on client navigation, which puts the
 * default icon back, so a MutationObserver re-applies the logo whenever the icon links change.
 * The original href is kept in data-orig and restored when leaving the admin.
 */
function TabIcon({ url }: { url: string | null }) {
  useEffect(() => {
    if (!url) return;
    const apply = () => {
      for (const l of document.querySelectorAll<HTMLLinkElement>(ICON_LINKS)) {
        l.dataset.orig ??= l.getAttribute("href") ?? "";
        if (l.getAttribute("href") !== url) l.setAttribute("href", url); // guard: no observer loop
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
    return () => {
      observer.disconnect();
      for (const l of document.querySelectorAll<HTMLLinkElement>(ICON_LINKS)) {
        if (l.dataset.orig !== undefined) l.setAttribute("href", l.dataset.orig);
        delete l.dataset.orig;
      }
    };
  }, [url]);
  return null;
}

const count = (n?: number) => (n === undefined ? "" : ` (${n})`);
const TABS: { href: string; label: (s?: Stats) => string }[] = [
  { href: "/admin", label: (s) => `ສິນຄ້າ${count(s?.products)}` },
  { href: "/admin/categories", label: (s) => `ໝວດໝູ່${count(s?.categories)}` },
  { href: "/admin/cards", label: (s) => `ກາດ${count(s?.cards)}` },
  { href: "/admin/songs", label: () => "ຄັງເພງ" },
  { href: "/admin/costs", label: () => "ຕົ້ນທຶນ" },
  { href: "/admin/shop", label: () => "ຂໍ້ມູນຮ້ານ" },
];

/** Shop name + account + tabs; only on the main admin pages. */
function AdminHeader({ name, email, logoUrl }: { name: string; email: string; logoUrl: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: stats } = useStats();
  const pending = usePendingOrders().data?.length ?? 0;
  if (!TABS.some((t) => t.href === pathname)) return null;

  const logout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <div className="sticky top-0 z-20 border-b border-adm-line bg-white">
      {/* Row 1: logo + full shop name (wraps instead of being cut off on phones) + sale button. */}
      <div className="flex items-center justify-between gap-2.5 px-4 pt-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-9 flex-none rounded-[10px] border border-adm-line bg-white object-cover" />
          ) : (
            <span className="flex-none text-adm"><Icon name="leaf" size={24} /></span>
          )}
          <div className="min-w-0 leading-tight font-bold">{name}</div>
        </div>
        <Link href="/sale" aria-label={pending ? `ໜ້າຂາຍ (ອໍເດີລໍຖ້າ ${pending})` : undefined} className="relative flex min-h-10 flex-none items-center gap-1.5 rounded-full bg-adm px-3.5 text-sm font-bold whitespace-nowrap text-white">
          <Icon name="cart" size={18} />
          ໜ້າຂາຍ
          {/* Orders waiting to be made (refreshed every minute). */}
          {pending > 0 && <CountBadge n={pending} className="absolute -top-1.5 -right-1.5 ring-2 ring-white" />}
        </Link>
      </div>
      {/* Row 2: account email + shop / password / logout icons. */}
      <div className="flex items-center justify-between gap-2 pr-2 pl-4">
        <div className="min-w-0 truncate text-xs text-[#6E6268]">{email}</div>
        <div className="flex flex-none text-[#4A3F44]">
          <a href="/" target="_blank" rel="noopener noreferrer" aria-label="ເບິ່ງໜ້າຮ້ານ" className="grid size-11 place-items-center"><Icon name="store" /></a>
          <Link href="/admin/password" aria-label="ປ່ຽນລະຫັດຜ່ານ" className="grid size-11 place-items-center"><Icon name="lock" /></Link>
          <button type="button" onClick={logout} aria-label="ອອກຈາກລະບົບ" className="grid size-11 cursor-pointer place-items-center"><Icon name="logout" /></button>
        </div>
      </div>
      <nav className="flex overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.href === pathname ? "page" : undefined}
            className={cx(
              "flex min-h-12 flex-1 flex-none items-center justify-center border-b-[3px] px-3.5 text-[15px] whitespace-nowrap",
              t.href === pathname ? "border-adm font-bold text-adm" : "border-transparent font-medium text-[#6E6268]",
            )}
          >
            {t.label(stats)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Sub-page header with a back button (product new/edit). */
export function BackHeader({ title, href = "/admin" }: { title: string; href?: string }) {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-2 border-b border-adm-line bg-white px-3 py-2.5">
      <Link href={href} aria-label="ກັບ" className="grid size-11 place-items-center rounded-full"><Icon name="back" size={22} /></Link>
      <h1 className="text-[19px] font-bold">{title}</h1>
    </div>
  );
}

/** Fixed bottom action bar, aligned with the admin column. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20">
      <div className="mx-auto flex max-w-3xl gap-2.5 border-t border-adm-line bg-white px-4 pt-3 pb-5">{children}</div>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="relative h-9 w-14 flex-none cursor-pointer">
      <span className={cx("absolute top-1 left-0.5 h-7 w-[52px] rounded-full transition-colors", checked ? "bg-adm" : "bg-[#A59BA0]")}>
        <span className={cx("absolute top-[3px] size-[22px] rounded-full bg-white transition-all", checked ? "left-[27px]" : "left-[3px]")} />
      </span>
    </button>
  );
}
