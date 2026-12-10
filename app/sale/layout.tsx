import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Loading } from "@/components/Loading";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: "ໜ້າຂາຍ", robots: { index: false } };

// Same frame as /admin: AdminShell checks the session (no login → /login). The data itself is
// protected by RLS in the database (sales tables are owner-only).
export default function SaleLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
