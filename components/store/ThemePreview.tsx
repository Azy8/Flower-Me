import type { PublicShop } from "@/lib/types";
import { Storefront } from "./Storefront";

/** Live, non-interactive thumbnail of a storefront: renders the real component at phone width, scaled down. */
export function ThemePreview({ shop, width, height }: { shop: PublicShop; width: number; height: number }) {
  return (
    <div aria-hidden="true" inert className="pointer-events-none relative overflow-hidden rounded-xl border border-p-line bg-white" style={{ width, height }}>
      <div style={{ width: 390, transform: `scale(${width / 390})`, transformOrigin: "top left" }}>
        <Storefront shop={shop} preview />
      </div>
    </div>
  );
}
