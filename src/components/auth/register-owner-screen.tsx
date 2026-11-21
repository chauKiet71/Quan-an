"use client";

import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
  Store,
  User,
  type LucideIcon,
} from "lucide-react";
import { registerOwner, type FormState } from "@/server/actions/auth";
import { AuthField, AuthLogo, FloatBadge, FormAlert, PasswordToggle } from "@/components/auth/auth-ui";
import { cn } from "@/lib/utils";

/* Mã QR trang trí (không quét được) */
const QR_PATTERN = "111010111101001101111010111000110010101011101010100110111001011101110100111010011";

const STRENGTH = [
  { label: "", color: "" },
  { label: "Yếu", color: "#e5484d" },
  { label: "Tạm được", color: "#f5a524" },
  { label: "Tốt", color: "#30a46c" },
  { label: "Rất tốt", color: "#0f6e56" },
] as const;

function passwordScore(v: string) {
  if (!v) return 0;
  let s = 0;
  if (v.length >= 8) s++;
  if (v.length >= 12) s++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
  if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) s++;
  return Math.max(s, 1);
}

function Group({ icon: Icon, tone, title, desc, children }: { icon: LucideIcon; tone: string; title: string; desc: string; children: ReactNode }) {
  return (
    <section className="mb-4 rounded-[20px] border border-line bg-paper p-5 sm:rounded-3xl sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className={cn("grid size-10 flex-none place-items-center rounded-xl", tone)}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <div>
          <h2 className="font-sans text-base font-bold tracking-normal">{title}</h2>
          <p className="text-[13px] text-ink-soft">{desc}</p>
        </div>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function RegisterOwnerScreen() {
  const [state, action, pending] = useActionState<FormState, FormData>(registerOwner, undefined);
  const [restaurantName, setRestaurantName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const fe = state?.fieldErrors ?? {};
  const score = passwordScore(password);
  const shownName = restaurantName.trim();

  return (
    <div className="grid min-h-dvh bg-canvas text-ink lg:grid-cols-[minmax(420px,1fr)_1.15fr]">
      {/* Panel thương hiệu */}
      <aside className="relative isolate flex flex-col overflow-hidden bg-forest px-6 pt-7 pb-8 text-white lg:sticky lg:top-0 lg:h-dvh lg:px-12 lg:py-9">
        <div aria-hidden className="absolute -top-52 -right-56 -z-10 size-[560px] bg-[radial-gradient(closest-side,rgb(198_241_107/0.32),transparent)]" />
        <div aria-hidden className="absolute -bottom-64 -left-60 -z-10 size-[560px] bg-[radial-gradient(closest-side,rgb(255_90_54/0.32),transparent)]" />
        <div className="hidden lg:block">
          <AuthLogo dark />
        </div>
        <p className="mb-3.5 font-display text-3xl leading-[1.04] font-extrabold tracking-[-0.025em] lg:mt-14 lg:text-[clamp(34px,3.4vw,46px)]">
          Mở quán online,
          <br />
          <span className="text-lime">dán QR là bán.</span>
        </p>
        <p className="max-w-[400px] leading-relaxed text-white/70">
          Tạo tài khoản chủ quán, thêm menu và in mã QR cho từng bàn. Khách quét là gọi món — không cần cài app.
        </p>

        {/* Xem trước bảng QR để bàn, cập nhật theo tên quán đang gõ */}
        <div className="hidden flex-1 place-items-center py-7 lg:grid" aria-hidden>
          <div className="relative w-[250px] -rotate-3 rounded-[26px] bg-paper px-[22px] pt-[22px] pb-[18px] text-center text-ink shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)]">
            <div className="absolute inset-x-4 -bottom-3 -z-10 h-3 rounded-b-[18px] bg-[#d9dcd6]" />
            <FloatBadge className="-top-6 -right-[120px] rotate-3" tone="bg-coral-soft text-tomato" icon={BellRing} title="Đơn mới · Bàn 1" sub="Trà sữa x2" />
            <FloatBadge className="bottom-10 -left-[120px] -rotate-2 [animation-delay:-2.5s]" tone="bg-forest-soft text-forest-3" icon={Printer} title="Đã in bill" sub="Máy in quầy" />
            <small className="text-[11px] font-bold tracking-[0.12em] text-ink-soft uppercase">Quét để gọi món</small>
            <p className={cn("mt-1 mb-3.5 min-h-7 truncate font-display text-[22px] font-extrabold", !shownName && "text-[#b8bdb7]")}>
              {shownName || "Tên quán của bạn"}
            </p>
            <div className="mx-auto size-[150px] rounded-[18px] bg-canvas p-3">
              <div className="grid h-full grid-cols-9 gap-0.5">
                {QR_PATTERN.split("").map((v, i) => (
                  <i key={i} className={cn("rounded-[2px]", v === "1" && "bg-ink")} />
                ))}
              </div>
            </div>
            <span className="mt-3.5 inline-flex rounded-full bg-forest px-3.5 py-[7px] text-[13px] font-bold text-white">Bàn 1</span>
            <span className="mt-2.5 block text-xs text-ink-soft">Xem trước bảng QR để bàn</span>
          </div>
        </div>

        <ol className="mt-6 grid gap-2.5 sm:grid-cols-3 lg:mt-0">
          {[
            { t: "Đăng ký", d: "Thông tin quán" },
            { t: "Chờ duyệt", d: "Quản trị viên xác nhận" },
            { t: "Bán hàng", d: "Thêm menu, in QR" },
          ].map((s, i) => (
            <li
              key={s.t}
              aria-current={i === 0 ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-[18px] border p-3.5 sm:block",
                i === 0 ? "border-lime bg-lime text-forest" : "border-white/10 bg-white/7",
              )}
            >
              <span className={cn("grid size-[26px] flex-none place-items-center rounded-full text-xs font-bold sm:mb-2.5", i === 0 ? "bg-forest text-lime" : "bg-white/12")}>
                {i + 1}
              </span>
              <div>
                <b className="block text-[13px]">{s.t}</b>
                <span className="text-xs opacity-70">{s.d}</span>
              </div>
            </li>
          ))}
        </ol>
      </aside>

      {/* Form */}
      <main className="-order-1 flex flex-col px-5 pt-5 pb-8 lg:order-none lg:px-12 lg:pt-7 lg:pb-10">
        <div className="flex items-center justify-end gap-3 text-sm text-ink-soft">
          <div className="mr-auto lg:hidden">
            <AuthLogo />
          </div>
          <span className="hidden sm:inline">Đã có tài khoản?</span>
          <Link href="/login" className="rounded-full border border-line bg-paper px-4 py-2 font-semibold text-ink hover:bg-canvas">
            Đăng nhập
          </Link>
        </div>

        <div className="mx-auto my-auto w-full max-w-[540px] pt-6 lg:py-10">
          <span className="text-[13px] font-bold tracking-[0.12em] text-tomato uppercase">Mở quán miễn phí</span>
          <h1 className="mt-3 mb-2.5 text-[clamp(30px,3.2vw,42px)] leading-[1.05] font-extrabold tracking-[-0.025em]">Mở quán trên QuétLàOrder</h1>
          <p className="mb-8 leading-relaxed text-ink-soft">Có menu online và mã QR cho từng bàn chỉ trong vài phút.</p>

          <FormAlert message={state?.error} />

          <form
            action={action}
            onReset={() => {
              // React reset form sau khi action chạy xong — đồng bộ lại phần xem trước
              setRestaurantName("");
              setPassword("");
            }}
          >
            <Group icon={Store} tone="bg-coral-soft text-tomato" title="Thông tin quán" desc="Hiện trên menu và hóa đơn của khách">
              <AuthField
                name="restaurantName"
                label="Tên quán"
                icon={Store}
                placeholder="VD: Chill Corner"
                required
                error={fe.restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
              />
              <AuthField name="address" label="Địa chỉ quán" icon={MapPin} required placeholder="Số nhà, đường, quận" autoComplete="street-address" error={fe.address} />
            </Group>

            <Group icon={User} tone="bg-forest-soft text-forest-3" title="Tài khoản chủ quán" desc="Dùng để đăng nhập trang quản lý">
              <div className="grid gap-4 sm:grid-cols-2">
                <AuthField name="name" label="Tên chủ quán" icon={User} placeholder="Nguyễn Văn A" autoComplete="name" required error={fe.name} />
                <AuthField name="phone" label="Số điện thoại" icon={Phone} required type="tel" placeholder="09xx xxx xxx" autoComplete="tel" error={fe.phone} />
              </div>
              <AuthField name="email" label="Email đăng nhập" icon={Mail} type="email" placeholder="ban@quancuaban.vn" autoComplete="email" required error={fe.email} />
              <AuthField
                name="password"
                label="Mật khẩu"
                icon={Lock}
                type={showPassword ? "text" : "password"}
                placeholder="Tối thiểu 8 ký tự"
                autoComplete="new-password"
                required
                error={fe.password}
                onChange={(e) => setPassword(e.target.value)}
                trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
              >
                {/* Chỉ hiện khi người dùng bắt đầu gõ mật khẩu */}
                {password && (
                  <div className="flex animate-pop-in flex-col gap-[7px]">
                    <div className="mt-0.5 flex gap-1.5" aria-hidden>
                      {[1, 2, 3, 4].map((n) => (
                        <i key={n} className="h-[5px] flex-1 rounded-full bg-line transition-colors" style={n <= score ? { background: STRENGTH[score].color } : undefined} />
                      ))}
                    </div>
                    <p className="flex justify-between text-xs text-ink-soft" aria-live="polite">
                      <span>Tối thiểu 8 ký tự</span>
                      <span style={{ color: STRENGTH[score].color }}>{STRENGTH[score].label}</span>
                    </p>
                  </div>
                )}
              </AuthField>
            </Group>

            <button
              type="submit"
              disabled={pending}
              aria-busy={pending || undefined}
              className="mt-2 flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-tomato text-base font-bold text-white shadow-[0_10px_28px_-10px_rgb(255_90_54/0.7)] transition hover:-translate-y-px hover:bg-tomato-dark disabled:translate-y-0 disabled:opacity-70"
            >
              {pending && <Loader2 className="size-[18px] animate-spin" aria-hidden />}
              Đăng ký mở quán
              {!pending && <ArrowRight className="size-[18px]" aria-hidden />}
            </button>

            <p className="mt-[18px] flex items-center gap-3 rounded-2xl bg-forest-soft px-4 py-3.5 text-sm leading-normal text-forest-2">
              <ShieldCheck className="size-[18px] flex-none text-forest-3" aria-hidden />
              Quán sẽ hoạt động sau khi quản trị viên duyệt.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
