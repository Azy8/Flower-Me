"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/Toaster";
import { ApiError, errorMessage } from "@/lib/api";
import { toast } from "@/lib/toast";

/**
 * Per-mutation toast text: `meta: { success: "ບັນທຶກແລ້ວ" }`, or a function of the mutation variables
 * when the wording depends on them. Mutations without it show no success toast (the page handles it).
 */
declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { success?: string | ((vars: unknown) => string) };
  }
}

/**
 * One QueryClient per browser tab (useState, not a module global: a global would be shared
 * between users during server rendering).
 */
export function QueryProvider({ children, loginPath = "/login" }: { children: ReactNode; loginPath?: string }) {
  const router = useRouter();
  const [client] = useState(() => {
    // Session expired / revoked anywhere (query or mutation) → back to login. One place instead of every page.
    // 403 NOT_SHOP_OWNER = signed in, but the account is not in public.admins.
    const onError = (e: unknown) => {
      if (e instanceof ApiError && (e.status === 401 || e.code === "NOT_SHOP_OWNER")) router.replace(loginPath);
    };
    return new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({
        // Every save / delete reports at the top of the screen: failures always, successes when the
        // mutation sets meta.success. Only translated messages are shown (never raw server errors).
        onError: (e) => {
          onError(e);
          if (!(e instanceof ApiError && e.status === 401)) toast.error(errorMessage(e));
        },
        onSuccess: (_data, vars, _r, mutation) => {
          const msg = mutation.meta?.success;
          if (msg) toast.success(typeof msg === "function" ? msg(vars) : msg);
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 30_000, // data counts as fresh for 30s: switching tabs reuses the cache, no refetch
          // Retry network/5xx errors twice; a 4xx (401, 404, validation) will not fix itself.
          retry: (count, e) => !(e instanceof ApiError && e.status < 500) && count < 2,
        },
      },
    });
  });

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
      {/* Floating panel to inspect the cache; renders nothing in production builds. */}
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </QueryClientProvider>
  );
}
