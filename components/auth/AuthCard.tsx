import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import { forwardRef } from "react";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";

/** Shared frame of the account pages (login, signup, forgot / reset password, verify email). */
export function AuthCard({ title, subtitle, back = "/", emoji = "🌸", children }: { title: string; subtitle?: ReactNode; back?: string | null; emoji?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-[#f7e3f3] to-[#e6d3f2] px-5 py-8">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(194,54,89,.12)]">
        {back && (
          <Link href={back} aria-label="ກັບ" className="grid size-11 place-items-center rounded-full border border-[#E8CED6]">
            <Icon name="back" size={22} />
          </Link>
        )}
        <div className="mt-3 text-4xl" aria-hidden="true">{emoji}</div>
        <h1 className="mt-2 text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm leading-relaxed text-[#6E6268]">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}

/** Label + input + inline error, styled like the login form. */
export const AuthInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode; suffix?: ReactNode }>(
  function AuthInput({ label, error, hint, suffix, className, ...props }, ref) {
    return (
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {label}
        <span className="flex items-center rounded-xl border-2 border-[#E8CED6] focus-within:border-[#C23659]">
          <input ref={ref} aria-invalid={!!error} className={cx("h-12 min-w-0 flex-1 rounded-xl px-3.5 text-base font-normal outline-none", className)} {...props} />
          {suffix && <span className="pr-3.5 text-sm font-normal whitespace-nowrap text-[#6E6268]">{suffix}</span>}
        </span>
        {error && <span role="alert" className="text-xs font-normal text-[#B42318]">{error}</span>}
        {hint && !error && <span className="text-xs font-normal text-[#6E6268]">{hint}</span>}
      </label>
    );
  },
);

export const authButton = "min-h-14 w-full cursor-pointer rounded-full bg-[#C23659] text-lg font-bold text-white disabled:cursor-not-allowed disabled:opacity-60";
export const authLink = "font-semibold text-[#C23659] underline-offset-2 hover:underline";

/** Form-level message (error or success). */
export function AuthNote({ tone = "error", children }: { tone?: "error" | "ok"; children: ReactNode }) {
  if (!children) return null;
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl px-3.5 py-2.5 text-sm leading-relaxed", tone === "error" ? "bg-[#FDECEC] text-[#B42318]" : "bg-[#E7F5EE] text-[#146C43]")}>
      {children}
    </p>
  );
}
