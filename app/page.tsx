"use client";

import { useEffect } from "react";
import { LoadFailed } from "@/components/store/LoadFailed";
import { StorefrontSkeleton } from "@/components/store/StorefrontSkeleton";
import { Storefront } from "@/components/store/Storefront";
import { useStorefront, useTabIcon } from "@/lib/store";

/** Home page = the shop. Static page; the data is loaded from Supabase in the browser. */
export default function ShopPage() {
  const { data: shop, error } = useStorefront();
  useTabIcon(shop?.logoUrl);
  useEffect(() => {
    if (shop) document.title = shop.name;
  }, [shop]);

  if (error) return <LoadFailed />;
  if (!shop) return <StorefrontSkeleton />;
  return <Storefront shop={shop} />;
}
