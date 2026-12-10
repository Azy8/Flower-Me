import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: "ຈັດການຮ້ານ", robots: { index: false } };

// The admin is client-rendered (session + URL are runtime data), so it streams behind Suspense.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
