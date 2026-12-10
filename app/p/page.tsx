import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { ProductView } from "./ProductView";

// useSearchParams (?id=) is only known in the browser → Suspense boundary for the static build.
export default function ProductPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProductView />
    </Suspense>
  );
}
