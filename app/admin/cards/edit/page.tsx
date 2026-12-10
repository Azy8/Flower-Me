"use client";

import { useSearchParams } from "next/navigation";
import { BackHeader } from "@/components/admin/AdminShell";
import { CardForm } from "@/components/admin/CardForm";
import { LoadError } from "@/components/admin/form";
import { CardFormSkeleton } from "@/components/admin/Skeleton";
import { ApiError } from "@/lib/api";
import { useCard } from "@/lib/query/cards";

export default function EditCardPage() {
  const card = useCard(Number(useSearchParams().get("id")));

  if (card.isPending) {
    return (
      <>
        <BackHeader title="ແກ້ໄຂກາດ" href="/admin/cards" />
        <CardFormSkeleton />
      </>
    );
  }
  if (card.error instanceof ApiError && card.error.status === 404) {
    return (
      <>
        <BackHeader title="ແກ້ໄຂກາດ" href="/admin/cards" />
        <p className="py-16 text-center text-[#6E6268]">ບໍ່ພົບກາດນີ້</p>
      </>
    );
  }
  if (card.isError) return <LoadError onRetry={() => card.refetch()} />;
  return <CardForm key={card.data.id} card={card.data} />;
}
