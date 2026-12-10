"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { BackHeader } from "@/components/admin/AdminShell";
import { Field, FormError } from "@/components/admin/form";
import { ApiError, FIELD_MESSAGES, toApiError } from "@/lib/api";
import { ChangePasswordSchema, type ChangePasswordInput } from "@/lib/schemas";
import { db } from "@/lib/supabase";

/**
 * Supabase Auth password change. The current password is checked first by signing in with it
 * (Supabase's own throttling applies), then the new one is set and other devices are signed out.
 */
async function changePassword(current: string, next: string) {
  const { data } = await db().auth.getUser();
  const email = data.user?.email;
  if (!email) throw new ApiError(401, "UNAUTHENTICATED");
  const check = await db().auth.signInWithPassword({ email, password: current });
  if (check.error) {
    const e = toApiError(check.error);
    throw e.code === "RATE_LIMITED" || e.code === "INTERNAL" ? e : new ApiError(400, "VALIDATION", { current: ["WRONG_PASSWORD"] });
  }
  const { error } = await db().auth.updateUser({ password: next });
  if (error) {
    const e = toApiError(error);
    throw e.fields?.password ? new ApiError(400, "VALIDATION", { next: e.fields.password }) : e;
  }
  await db().auth.signOut({ scope: "others" });
}

const EMPTY = { current: "", password: "", confirm: "" };

/** Change the owner's password. Other signed-in devices are signed out; this one stays signed in. */
export default function PasswordPage() {
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<unknown>(null); // network / unexpected error
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(ChangePasswordSchema),
    defaultValues: EMPTY,
  });

  const onSubmit = async ({ current, password }: ChangePasswordInput) => {
    setSaved(false);
    setFailure(null);
    try {
      await changePassword(current, password);
      reset(EMPTY);
      setSaved(true);
    } catch (e) {
      // API field names are current / next ("next" is "password" in this form).
      const f = e instanceof ApiError ? e.fields : undefined;
      if (f?.current) setError("current", { message: FIELD_MESSAGES[f.current[0]] });
      else if (f?.next) setError("password", { message: FIELD_MESSAGES[f.next[0]] });
      else setFailure(e);
    }
  };

  const input = (name: keyof ChangePasswordInput, label: string, autoComplete: string) => (
    <Field label={label} error={errors[name]?.message}>
      <input type="password" autoComplete={autoComplete} className="field" aria-invalid={!!errors[name]} {...register(name)} />
    </Field>
  );

  return (
    <>
      <BackHeader title="ປ່ຽນລະຫັດຜ່ານ" href="/admin/shop" />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 px-4 pt-4 pb-10">
        <div className="panel gap-4">
          {input("current", "ລະຫັດຜ່ານປັດຈຸບັນ", "current-password")}
          {input("password", "ລະຫັດຜ່ານໃໝ່", "new-password")}
          {input("confirm", "ຢືນຢັນລະຫັດຜ່ານໃໝ່", "new-password")}
          <p className="hint">ຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ. ຫຼັງປ່ຽນແລ້ວ ອຸປະກອນອື່ນທີ່ເຂົ້າສູ່ລະບົບໄວ້ຈະຖືກອອກຈາກລະບົບ.</p>
        </div>
        <FormError error={failure} />
        {saved && <p role="status" className="rounded-xl bg-[#E7F5EE] px-3.5 py-2.5 text-sm text-[#146C43]">ປ່ຽນລະຫັດຜ່ານແລ້ວ ✓</p>}
        <button disabled={isSubmitting} className="btn-primary text-[17px]">{isSubmitting ? "ກຳລັງບັນທຶກ…" : "ບັນທຶກລະຫັດຜ່ານໃໝ່"}</button>
        <p className="hint text-center">
          ລືມລະຫັດຜ່ານປັດຈຸບັນ? ອອກຈາກລະບົບ ແລ້ວໃຊ້ <Link href="/forgot-password" className="font-semibold text-adm underline">ລືມລະຫັດຜ່ານ</Link>
        </p>
      </form>
    </>
  );
}
