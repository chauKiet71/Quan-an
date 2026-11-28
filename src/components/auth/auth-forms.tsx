"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Lock, Mail, User } from "lucide-react";
import { login, registerCustomer } from "@/server/actions/auth";
import { AuthField, FormAlert, PasswordToggle } from "@/components/auth/auth-ui";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action}>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormAlert message={state?.error} />
      <div className="flex flex-col gap-4 rounded-[20px] border border-line bg-paper p-5 sm:rounded-3xl sm:p-6">
        <AuthField name="email" label="Email" icon={Mail} type="email" placeholder="ban@quancuaban.vn" autoComplete="email" required error={fe.email} />
        <AuthField
          name="password"
          label="Mật khẩu"
          icon={Lock}
          type={showPassword ? "text" : "password"}
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          required
          error={fe.password}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-forest text-base font-bold text-white shadow-[0_10px_28px_-12px_rgb(4_52_44/0.7)] transition hover:-translate-y-px hover:bg-forest-2 disabled:translate-y-0 disabled:opacity-70"
      >
        {pending && <Loader2 className="size-[18px] animate-spin" aria-hidden />}
        Đăng nhập
        {!pending && <ArrowRight className="size-[18px]" aria-hidden />}
      </button>
      <p className="mt-6 text-center text-sm text-ink-soft">
        Chưa có tài khoản?{" "}
        <Link
          href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
          className="font-bold text-ink underline decoration-tomato decoration-2 underline-offset-4"
        >
          Đăng ký
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-ink-soft">
        Chủ quán chưa có tài khoản?{" "}
        <Link href="/register-owner" className="font-bold text-ink underline decoration-tomato decoration-2 underline-offset-4">
          Mở quán miễn phí
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(registerCustomer, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action}>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormAlert message={state?.error} />
      <div className="flex flex-col gap-4 rounded-[20px] border border-line bg-paper p-5 sm:rounded-3xl sm:p-6">
        <AuthField name="name" label="Họ tên" icon={User} placeholder="Nguyễn Văn A" autoComplete="name" required error={fe.name} />
        <AuthField name="email" label="Email" icon={Mail} type="email" placeholder="ban@email.com" autoComplete="email" required error={fe.email} />
        <AuthField
          name="password"
          label="Mật khẩu"
          icon={Lock}
          type={showPassword ? "text" : "password"}
          placeholder="Tối thiểu 8 ký tự"
          autoComplete="new-password"
          required
          minLength={8}
          error={fe.password}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-forest text-base font-bold text-white shadow-[0_10px_28px_-12px_rgb(4_52_44/0.7)] transition hover:-translate-y-px hover:bg-forest-2 disabled:translate-y-0 disabled:opacity-70"
      >
        {pending && <Loader2 className="size-[18px] animate-spin" aria-hidden />}
        Tạo tài khoản
        {!pending && <ArrowRight className="size-[18px]" aria-hidden />}
      </button>
      <p className="mt-6 text-center text-sm text-ink-soft">
        Đã có tài khoản?{" "}
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          className="font-bold text-ink underline decoration-tomato decoration-2 underline-offset-4"
        >
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
