"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { AuthCard, AuthInput, AuthNote, authButton, authLink } from "@/components/auth/AuthCard";
import { Loading } from "@/components/Loading";
import { applyServerErrors } from "@/components/admin/form";
import { ApiError, errorMessage, toApiError } from "@/lib/api";
import { ResetSchema, type ResetInput } from "@/lib/schemas";
import { db } from "@/lib/supabase";

/**
 * Opened from the Supabase email link. The Supabase client reads the one-time recovery session
 * from the URL on load; then the owner sets a new password. Every device is signed out afterwards.
 */
export function ResetForm() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(ResetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  useEffect(() => {
    // getSession() waits until the link in the URL has been processed.
    db().auth.getSession().then(({ data }) => setState(data.session ? "ready" : "invalid"), () => setState("invalid"));
  }, []);

  const onSubmit = async ({ password }: ResetInput) => {
    try {
      const { error } = await db().auth.updateUser({ password });
      if (error) throw toApiError(error);
      await db().auth.signOut({ scope: "global" }); // sign out every device, including this one
      setState("done");
    } catch (e) {
      applyServerErrors(e, setError);
      if (!(e instanceof ApiError && e.fields)) setError("root", { message: errorMessage(e) });
    }
  };

  if (state === "checking") return <Loading />;

  if (state === "done") {
    return (
      <AuthCard title="ຕັ້ງລະຫັດຜ່ານໃໝ່ແລ້ວ" emoji="✅" back={null}>
        <div className="flex flex-col gap-4">
          <AuthNote tone="ok">ທຸກອຸປະກອນທີ່ເຂົ້າສູ່ລະບົບໄວ້ຖືກອອກຈາກລະບົບແລ້ວ. ເຂົ້າສູ່ລະບົບດ້ວຍລະຫັດຜ່ານໃໝ່ໄດ້ເລີຍ.</AuthNote>
          <Link href="/login" className={`${authButton} grid place-items-center`}>ເຂົ້າສູ່ລະບົບ</Link>
        </div>
      </AuthCard>
    );
  }

  if (state === "invalid") {
    return (
      <AuthCard title="ລິ້ງບໍ່ຖືກຕ້ອງ" emoji="⚠️" back="/login">
        <p className="text-sm">ລິ້ງນີ້ໝົດອາຍຸ ຫຼື ຖືກໃຊ້ໄປແລ້ວ. ກະລຸນາ <Link href="/forgot-password" className={authLink}>ຂໍລິ້ງໃໝ່</Link></p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="ຕັ້ງລະຫັດຜ່ານໃໝ່" subtitle="ຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ" emoji="🔑" back="/login">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <AuthInput label="ລະຫັດຜ່ານໃໝ່" type="password" autoComplete="new-password" error={errors.password?.message} {...register("password")} />
        <AuthInput label="ຢືນຢັນລະຫັດຜ່ານໃໝ່" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <AuthNote>{errors.root?.message}</AuthNote>
        <button disabled={isSubmitting} className={authButton}>{isSubmitting ? "ກຳລັງບັນທຶກ…" : "ບັນທຶກລະຫັດຜ່ານໃໝ່"}</button>
      </form>
    </AuthCard>
  );
}
