"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { FormError, LoadError } from "@/components/admin/form";
import { Pager, usePaged } from "@/components/admin/Pager";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { useCategories, useCategoryMutations } from "@/lib/query/products";
import { CategorySchema } from "@/lib/schemas";
import type { AdminCategory } from "@/lib/types";

export default function CategoriesPage() {
  const categories = useCategories();
  if (categories.isPending) return <Loading />;
  if (categories.isError) return <LoadError onRetry={() => categories.refetch()} />;
  return <CategoryList categories={categories.data} />;
}

function CategoryList({ categories }: { categories: AdminCategory[] }) {
  const m = useCategoryMutations();
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const paged = usePaged(categories); // whole list is loaded (small, and reordering needs all ids)
  const busy = m.add.isPending || m.rename.isPending || m.reorder.isPending || m.remove.isPending;
  const error = m.add.error ?? m.rename.error ?? m.reorder.error ?? m.remove.error;

  // "Add" is a real form → React Hook Form. Inline rename is one controlled input → plain state is enough.
  const addForm = useForm({ resolver: zodResolver(CategorySchema), defaultValues: { name: "" } });
  const add = addForm.handleSubmit(({ name }) =>
    // On failure the error is already in m.add.error (shown below); swallow it here.
    m.add.mutateAsync({ name, sort: categories.length }).then(() => addForm.reset(), () => {}),
  );

  const rename = (e: FormEvent) => {
    e.preventDefault();
    m.rename.mutate(editing!, { onSuccess: () => setEditing(null) });
  };
  // Swap with the neighbour and save the full order (= order of category buttons on the storefront).
  const move = (i: number, dir: -1 | 1) => {
    const ids = categories.map((c) => c.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    m.reorder.mutate(ids);
  };

  return (
    <main className="flex flex-col gap-3 px-4 pt-4 pb-6">
      <div>
        <h1 className="text-[22px] font-bold">ຈັດການໝວດໝູ່</h1>
        <p className="mt-0.5 text-[13px] text-[#6E6268]">ລຳດັບຢູ່ນີ້ຄືລຳດັບຂອງປຸ່ມໝວດໝູ່ໃນໜ້າຮ້ານ</p>
      </div>

      <ul className="flex flex-col gap-2">
        {paged.items.map((c, j) => {
          const i = paged.offset + j; // index in the full list (for reordering)
          return (
            <li key={c.id} className="lift rounded-2xl border border-adm-line bg-white px-3.5 py-3 hover:border-adm/40">
              {editing?.id === c.id ? (
                <form onSubmit={rename} className="flex gap-2">
                  <label className="sr-only" htmlFor={`cat-${c.id}`}>ຊື່ໝວດໝູ່</label>
                  <input id={`cat-${c.id}`} autoFocus required maxLength={60} className="field" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                  <button disabled={busy} className="btn-primary rounded-xl px-4">ບັນທຶກ</button>
                  <button type="button" onClick={() => setEditing(null)} className="btn-outline rounded-xl px-4">ຍົກເລີກ</button>
                </form>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="grid size-10 flex-none place-items-center rounded-xl bg-adm-soft text-adm"><Icon name="tag" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{c.name}</div>
                    <div className="text-xs text-[#6E6268]">{c.productCount} ສິນຄ້າ</div>
                  </div>
                  <div className="flex flex-col">
                    <button type="button" disabled={i === 0 || busy} aria-label={`ເລື່ອນ ${c.name} ຂຶ້ນ`} onClick={() => move(i, -1)} className="grid h-6 w-9 cursor-pointer place-items-center text-[#6E6268] disabled:opacity-30"><Icon name="chevron" size={16} className="-rotate-90" /></button>
                    <button type="button" disabled={i === categories.length - 1 || busy} aria-label={`ເລື່ອນ ${c.name} ລົງ`} onClick={() => move(i, 1)} className="grid h-6 w-9 cursor-pointer place-items-center text-[#6E6268] disabled:opacity-30"><Icon name="chevron" size={16} className="rotate-90" /></button>
                  </div>
                  <button type="button" aria-label={`ແກ້ຊື່ໝວດ ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })} className="grid size-11 cursor-pointer place-items-center rounded-full text-adm"><Icon name="edit" /></button>
                  <button type="button" aria-label={`ລຶບໝວດ ${c.name}`} onClick={() => setDeleting(c.id)} className="grid size-11 cursor-pointer place-items-center rounded-full text-[#B42318]"><Icon name="trash" /></button>
                </div>
              )}
              {deleting === c.id && (
                <div role="alertdialog" aria-label="ຢືນຢັນການລຶບ" className="mt-3 rounded-xl bg-[#FEECEA] p-3">
                  <p className="text-sm text-[#8A1C12]">{c.productCount ? `ລຶບບໍ່ໄດ້: ຍັງມີສິນຄ້າ ${c.productCount} ລາຍການໃນໝວດນີ້ ຍ້າຍ ຫຼື ລຶບສິນຄ້າກ່ອນ` : `ລຶບໝວດ "${c.name}" ແທ້ບໍ?`}</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setDeleting(null)} className="btn-outline flex-1 rounded-xl">ຍົກເລີກ</button>
                    <button type="button" disabled={busy || c.productCount > 0} onClick={() => m.remove.mutate(c.id, { onSuccess: () => setDeleting(null) })} className="btn flex-1 rounded-xl bg-[#B42318] text-white">ລຶບໝວດ</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager {...paged} />

      <form onSubmit={add} noValidate className="panel">
        <label htmlFor="new-cat" className="font-bold">ເພີ່ມໝວດໝູ່ໃໝ່</label>
        <input id="new-cat" placeholder="ຊື່ໝວດໝູ່ໃໝ່ ເຊັ່ນ ດອກໄມ້ງານແຕ່ງ" className="field" aria-invalid={!!addForm.formState.errors.name} {...addForm.register("name")} />
        {addForm.formState.errors.name && <p role="alert" className="text-xs font-semibold text-[#B42318]">{addForm.formState.errors.name.message}</p>}
        <button disabled={busy} className="btn-primary rounded-xl">
          <Icon name="plus" />
          ເພີ່ມໝວດໝູ່
        </button>
      </form>
      <FormError error={error} />
    </main>
  );
}
