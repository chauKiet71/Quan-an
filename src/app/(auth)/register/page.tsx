import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/auth-forms";
import { AuthLogo } from "@/components/auth/auth-ui";

export const metadata: Metadata = { title: "Đăng ký" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-canvas px-5 pt-5 pb-8 text-ink sm:px-8 sm:pt-7">
      <div aria-hidden className="absolute -top-60 -right-40 -z-10 size-[640px] bg-[radial-gradient(closest-side,rgb(198_241_107/0.4),transparent_70%)]" />
      <div aria-hidden className="absolute -bottom-72 -left-48 -z-10 size-[640px] bg-[radial-gradient(closest-side,rgb(255_90_54/0.14),transparent_70%)]" />

      <div className="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3">
        <AuthLogo />
        <Link href="/" className="rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas">
          Trang chủ
        </Link>
      </div>

      <main className="mx-auto my-auto w-full max-w-[440px] pt-10 sm:py-12">
        <span className="text-[13px] font-bold tracking-[0.12em] text-tomato uppercase">Đăng ký</span>
        <h1 className="mt-3 mb-2.5 text-[clamp(32px,3.4vw,44px)] leading-[1.05] font-extrabold tracking-[-0.025em]">Tạo tài khoản khách</h1>
        <p className="mb-8 leading-relaxed text-ink-soft">Đăng nhập khi gọi món để xem lại các lần bạn đã gọi ở mọi quán.</p>
        <RegisterForm next={typeof next === "string" ? next : undefined} />
      </main>
    </div>
  );
}
