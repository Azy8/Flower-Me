import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { ResetForm } from "./ResetForm";

// The URL carries a secret token: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = { title: "ຕັ້ງລະຫັດຜ່ານໃໝ່", robots: { index: false }, referrer: "no-referrer" };

export default function ResetPasswordPage() {
  // useSearchParams (token) is runtime data → render behind Suspense.
  return (
    <Suspense fallback={<Loading />}>
      <ResetForm />
    </Suspense>
  );
}
