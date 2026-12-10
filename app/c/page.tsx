"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CardView } from "@/components/card/CardView";
import { Loading } from "@/components/Loading";
import { getCard } from "@/lib/store";
import type { PublicCard } from "@/lib/types";
import CardNotFound from "./CardNotFound";

// /c?t=<token>: greeting card opened from its QR code. Private (noindex is set in app/c/layout.tsx).
export default function CardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CardLoader />
    </Suspense>
  );
}

function CardLoader() {
  const token = useSearchParams().get("t") ?? "";
  // undefined = loading, null = missing / disabled / error
  const [card, setCard] = useState<PublicCard | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    getCard(token).then(
      (c) => alive && setCard(c),
      () => alive && setCard(null),
    );
    return () => {
      alive = false;
    };
  }, [token]);

  if (card === undefined) return <Loading />;
  if (!card) return <CardNotFound />;
  return <CardView card={card} />;
}
