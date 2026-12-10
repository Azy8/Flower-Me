"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { AuthCard, AuthInput, AuthNote, authButton, authLink } from "@/components/auth/AuthCard";
import { errorMessage, toApiError } from "@/lib/api";
import { ForgotSchema, type ForgotInput } from "@/lib/schemas";
import { db } from "@/lib/supabase";

/** Ask for a reset link. The answer is the same whether or not the email has an account (no enumeration). */
export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(ForgotSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (form: ForgotInput) => {
    try {
      // Supabase emails a link back to /reset-password (that URL must be in Auth → URL Configuration → Redirect URLs).
      const { error } = await db().auth.resetPasswordForEmail(form.email, { redirectTo: `${location.origin}/reset-password` });
      // Rate limits are worth showing; any other answer looks the same (no account enumeration).
      if (error && toApiError(error).code === "RATE_LIMITED") throw toApiError(error);
      setSent(true);
    } catch (e) {
      setError("root", { message: errorMessage(e) });
    }
  };

  return (
    <AuthCard title="ລືມລະຫັດຜ່ານ" subtitle="ໃສ່ອີເມວທີ່ໃຊ້ເຂົ້າສູ່ລະບົບ ເຮົາຈະສົ່ງລິ້ງຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້" emoji="🔑" back="/login">
      {sent ? (
        <div className="flex flex-col gap-4">
          <AuthNote tone="ok">ຖ້າອີເມວນີ້ມີບັນຊີ ເຮົາໄດ້ສົ່ງລິ້ງໄປແລ້ວ. ລິ້ງໃຊ້ໄດ້ 1 ຊົ່ວໂມງ (ກວດເບິ່ງໃນ Spam ນຳ).</AuthNote>
          <Link href="/login" className={`${authButton} grid place-items-center`}>ກັບໄປໜ້າເຂົ້າສູ່ລະບົບ</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <AuthInput label="ອີເມວ" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          <AuthNote>{errors.root?.message}</AuthNote>
          <button disabled={isSubmitting} className={authButton}>{isSubmitting ? "ກຳລັງສົ່ງ…" : "ສົ່ງລິ້ງ"}</button>
          <p className="text-center text-sm">
            ຈື່ໄດ້ແລ້ວ? <Link href="/login" className={authLink}>ເຂົ້າສູ່ລະບົບ</Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}
