"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";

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
      mutationCache: new MutationCache({ onError }),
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
      {/* Floating panel to inspect the cache; renders nothing in production builds. */}
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </QueryClientProvider>
  );
}
