"use client";

import { BackHeader } from "@/components/admin/AdminShell";
import { LoadError } from "@/components/admin/form";
import { ProductForm } from "@/components/admin/ProductForm";
import { Loading } from "@/components/Loading";
import { useCategories } from "@/lib/query/products";

export default function NewProductPage() {
  const categories = useCategories();
  if (categories.isPending) return <Loading />;
  if (categories.isError) return <LoadError onRetry={() => categories.refetch()} />;
  if (!categories.data.length) {
    return (
      <>
        <BackHeader title="ເພີ່ມສິນຄ້າ" />
        <p className="py-16 text-center text-[#6E6268]">ເພີ່ມໝວດໝູ່ກ່ອນ ແລ້ວຈຶ່ງເພີ່ມສິນຄ້າໄດ້</p>
      </>
    );
  }
  return <ProductForm categories={categories.data} />;
}
