"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Icon } from "@/components/icons";
import { errorMessage } from "@/lib/api";
import { signIn } from "@/lib/query/shop";
import { LoginSchema, type LoginInput } from "@/lib/schemas";

/** Owner login (Supabase Auth). Only accounts listed in public.admins can open the admin. */
export default function LoginPage() {
  const router = useRouter();
  // No QueryClient on this page (it lives in the admin layout), so plain RHF + an async onSubmit.
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  const onSubmit = async (form: LoginInput) => {
    try {
      await signIn(form.email, form.password, form.remember);
      router.replace("/admin");
    } catch (e) {
      setError("root", { message: errorMessage(e) }); // "root" = an error for the whole form, not one field
    }
  };
  const err = (msg?: string) => msg && <span role="alert" className="text-xs text-[#B42318]">{msg}</span>;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-[#f7e3f3] to-[#e6d3f2] px-5 py-8">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(194,54,89,.12)]">
        <Link href="/" aria-label="ກັບໄປໜ້າຮ້ານ" className="grid size-11 place-items-center rounded-full border border-[#E8CED6]"><Icon name="back" size={22} /></Link>
        <div className="mt-3 text-4xl" aria-hidden="true">🌸</div>
        <h1 className="mt-2 text-2xl font-bold">ເຂົ້າສູ່ລະບົບຈັດການຮ້ານ</h1>
        <p className="mt-1 text-sm text-[#6E6268]">ສຳລັບເຈົ້າຂອງຮ້ານເທົ່ານັ້ນ</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            ອີເມວ
            <input type="email" autoComplete="email" aria-invalid={!!errors.email} className="h-[52px] rounded-xl border-2 border-[#E8CED6] px-3.5 text-base" {...register("email")} />
            {err(errors.email?.message)}
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            ລະຫັດຜ່ານ
            <input type="password" autoComplete="current-password" aria-invalid={!!errors.password} className="h-[52px] rounded-xl border-2 border-[#E8CED6] px-3.5 text-base" {...register("password")} />
            {err(errors.password?.message)}
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-[#C23659]" {...register("remember")} />
              ຈື່ການເຂົ້າສູ່ລະບົບໄວ້
            </label>
            <Link href="/forgot-password" className="text-sm font-semibold text-[#C23659] underline-offset-2 hover:underline">ລືມລະຫັດຜ່ານ?</Link>
          </div>
          {errors.root && <p role="alert" className="text-sm leading-relaxed text-[#B42318]">{errors.root.message}</p>}
          <button disabled={isSubmitting} className="min-h-14 cursor-pointer rounded-full bg-[#C23659] text-lg font-bold text-white disabled:opacity-60">
            {isSubmitting ? "ກຳລັງເຂົ້າສູ່ລະບົບ…" : "ເຂົ້າສູ່ລະບົບ"}
          </button>
        </form>
      </div>
    </main>
  );
}
