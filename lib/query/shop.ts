"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, toApiError, unwrap } from "@/lib/api";
import type { ShopInput } from "@/lib/schemas";
import { getShopInfo, invalidateStorefront, toShopRow } from "@/lib/store";
import { db, setRemember } from "@/lib/supabase";
import type { Me, ShopSettings, Stats } from "@/lib/types";
import { qk } from "./keys";

/**
 * Signed-in owner + shop settings. Rarely changes, so it stays fresh for 5 minutes.
 * 401 (no session) and 403 (signed in but not listed in public.admins) send the user to /login.
 */
export const useMe = () =>
  useQuery({
    queryKey: qk.me,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Me> => {
      const { data } = await db().auth.getSession();
      const user = data.session?.user;
      if (!user) throw new ApiError(401, "UNAUTHENTICATED");
      const admin = unwrap(await db().from("admins").select("user_id").eq("user_id", user.id).maybeSingle());
      if (!admin) {
        await signOut();
        throw new ApiError(403, "NOT_SHOP_OWNER");
      }
      return { email: user.email ?? "", shop: (await getShopInfo(true)) as ShopSettings };
    },
  });

/** Totals for tab badges / tiles (lists are paginated, so they can't be counted client-side). */
export const useStats = () => useQuery({ queryKey: qk.stats, queryFn: async () => unwrap(await db().rpc("admin_stats")) as Stats });

export function useSaveShop() {
  const qc = useQueryClient();
  return useMutation({
    meta: { success: "ບັນທຶກແລ້ວ" },
    mutationFn: async (data: ShopInput) => {
      const rows = unwrap(await db().from("shop").update(toShopRow(data)).eq("id", 1).select("id"));
      if (!rows.length) throw new ApiError(403, "NOT_SHOP_OWNER"); // RLS: not an admin
    },
    // Refetch `me` (normalized values, e.g. TikTok name) + drop the cached storefront.
    onSuccess: () => {
      invalidateStorefront();
      return qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}

/** Instant, local-only preview of the admin color (written into the cached `me`). Saving makes it real. */
export function usePreviewAdminColor() {
  const qc = useQueryClient();
  return (patch: Pick<ShopSettings, "adminColor" | "adminHue">) =>
    qc.setQueryData<Me>(qk.me, (me) => me && { ...me, shop: { ...me.shop, ...patch } });
}

/* ---------------- Auth (Supabase Auth) ---------------- */

/** Sign in, then make sure this account is the shop owner (listed in public.admins). */
export async function signIn(email: string, password: string, remember: boolean) {
  setRemember(remember);
  const { data, error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw toAuthError(error);
  const admin = unwrap(await db().from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle());
  if (!admin) {
    await signOut();
    throw new ApiError(403, "NOT_SHOP_OWNER");
  }
}

export async function signOut() {
  await db().auth.signOut({ scope: "local" });
}

const toAuthError = (e: { code?: string; status?: number }) => {
  const err = toApiError(e);
  // Any other 400 = bad credentials. Same answer for "no such user" and "wrong password" (no account enumeration).
  return err.code === "INTERNAL" && e.status === 400 ? new ApiError(400, "INVALID_CREDENTIALS") : err;
};
