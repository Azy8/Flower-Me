"use client";

import { useSearchParams } from "next/navigation";
import { BackHeader } from "@/components/admin/AdminShell";
import { LoadError } from "@/components/admin/form";
import { ProductForm } from "@/components/admin/ProductForm";
import { Loading } from "@/components/Loading";
import { ApiError } from "@/lib/api";
import { useCategories, useProduct } from "@/lib/query/products";

export default function EditProductPage() {
  const id = Number(useSearchParams().get("id"));
  const product = useProduct(id);
  const categories = useCategories();

  if (product.isPending || categories.isPending) return <Loading />;
  if (product.error instanceof ApiError && product.error.status === 404) {
    return (
      <>
        <BackHeader title="ແກ້ໄຂສິນຄ້າ" />
        <p className="py-16 text-center text-[#6E6268]">ບໍ່ພົບສິນຄ້ານີ້</p>
      </>
    );
  }
  if (product.isError || categories.isError) return <LoadError onRetry={() => Promise.all([product.refetch(), categories.refetch()])} />;
  // key: a different product → a fresh form with its own defaultValues.
  return <ProductForm key={product.data.id} product={product.data} categories={categories.data} />;
}
