import Link from "next/link";
import { ArrowRight, BellRing, Check, ChefHat, Play, QrCode, Wallet, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const HOME_BY_ROLE = { ADMIN: "/admin", OWNER: "/owner", CUSTOMER: "/me" } as const;

/* Nút bo tròn kiểu hiện đại, chỉ dùng cho trang chủ (khác buttonClass "Chill pop" của app) */
const btn = (variant: "coral" | "forest" | "ghost" | "lime" | "outline", size: "md" | "lg" = "md") =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition hover:-translate-y-px",
    size === "lg" ? "h-[54px] px-[26px] text-base" : "h-11 px-5 text-[15px]",
    {
      coral: "bg-tomato text-white shadow-[0_8px_24px_-8px_rgb(255_90_54/0.6)] hover:bg-tomato-dark",
      forest: "bg-forest text-white hover:bg-forest-2",
      ghost: "border border-line bg-paper text-ink hover:bg-canvas",
      lime: "bg-lime text-forest hover:brightness-95",
      outline: "border border-white/25 text-white hover:bg-white/10",
    }[variant],
  );

const card = "rounded-[28px] border border-line bg-paper";

function HomeLogo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold">
      <span className="grid size-9 place-items-center rounded-[11px] bg-linear-135 from-tomato to-[#ff9a5c] text-white">
        <QrCode className="size-[18px]" strokeWidth={2.4} />
      </span>
      <span>
        Quét<span className="text-tomato">Là</span>Order
      </span>
    </Link>
  );
}

/* Mã QR trang trí (không quét được) — cố định để render ổn định */
const QR_PATTERN = [
  "111010111",
  "101001101",
  "111010111",
  "000110010",
  "101011101",
  "010100110",
  "111001011",
  "101110100",
  "111010011",
];

const ORDER_ITEMS = [
  { n: "Trà sữa đường đen", q: "x2 · 70.000đ", s: "done", g: "from-[#c9a27a] to-[#6b4226]" },
  { n: "Cà phê muối", q: "x1 · 35.000đ", s: "cook", g: "from-[#f3e3c3] to-[#a77b4f]" },
  { n: "Bánh tráng trộn", q: "x1 · 25.000đ", s: "wait", g: "from-[#ffcf8a] to-[#e0602e]" },
  { n: "Trà chanh giã tay", q: "x3 · 75.000đ", s: "wait", g: "from-[#d4f36b] to-[#5aa05a]" },
] as const;

const STATUS = {
  done: { label: "Đã xong", cls: "bg-forest-soft text-forest-3" },
  cook: { label: "Đang làm", cls: "bg-[#fff4d6] text-[#a06a00]" },
  wait: { label: "Chờ", cls: "bg-[#eef0ee] text-ink-soft" },
} as const;

const REVENUE_BARS = [40, 55, 48, 70, 62, 85, 92, 58, 66, 74, 60, 80, 96, 88];

export default async function Home() {
  const user = await getCurrentUser();
  const demo = process.env.NODE_ENV !== "production";
  const homeHref = user ? HOME_BY_ROLE[user.role] : null;

  return (
    <div className="overflow-x-hidden bg-canvas text-ink">
      {/* NAV */}
      <nav className="sticky top-0 z-50 bg-canvas/75 backdrop-blur-md backdrop-saturate-150">
        <div className="mx-auto flex h-[72px] max-w-[1180px] items-center gap-4 px-5 sm:gap-8 sm:px-6">
          <HomeLogo />
          <div className="hidden gap-7 text-sm font-medium text-ink-soft lg:flex">
            <a href="#how" className="hover:text-ink">Cách hoạt động</a>
            <a href="#features" className="hover:text-ink">Tính năng</a>
            <a href="#cta" className="hover:text-ink">Bắt đầu</a>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            {homeHref ? (
              <Link href={homeHref} className={btn("forest")}>
                Vào trang của tôi
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden px-3 text-sm font-semibold hover:underline sm:block">
                  Đăng nhập
                </Link>
                <Link href="/register-owner" className={btn("forest")}>
                  Mở quán<span className="hidden sm:inline"> miễn phí</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="relative isolate pt-10 pb-24 lg:pt-[72px]">
        <div aria-hidden className="absolute -top-52 -right-[10%] -z-10 size-[720px] bg-[radial-gradient(closest-side,rgb(198_241_107/0.55),transparent_70%)]" />
        <div aria-hidden className="absolute top-52 -left-52 -z-10 size-[600px] bg-[radial-gradient(closest-side,rgb(255_90_54/0.16),transparent_70%)]" />
        <div className="mx-auto grid max-w-[1180px] items-center gap-14 px-6 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1.5 pr-3 pl-1.5 text-[13px] font-semibold text-ink-soft">
              <b className="rounded-full bg-forest-soft px-2 py-0.5 text-xs text-forest-3">Mới</b>
              Kết nối mọi máy in hóa đơn POS
            </span>
            <h1 className="my-[22px] text-[clamp(42px,5vw,68px)] leading-[0.98] font-extrabold tracking-[-0.025em]">
              Khách quét QR.
              <br />
              <span className="bg-linear-90 from-forest-3 to-tomato bg-clip-text text-transparent">Quán chạy êm.</span>
            </h1>
            <p className="max-w-[520px] text-lg leading-relaxed text-ink-soft">
              Menu điện tử, gọi món theo đợt, bếp nhận đơn realtime và thanh toán VietQR — tất cả trên điện thoại của khách. Không cần cài app.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register-owner" className={btn("coral", "lg")}>
                Mở quán miễn phí <ArrowRight className="size-[18px]" />
              </Link>
              {demo && (
                <Link href="/t/dev-ban-1" className={btn("ghost", "lg")}>
                  <Play className="size-[18px] fill-tomato text-tomato" /> Xem demo bàn 1
                </Link>
              )}
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
              {["Khách không cần cài app", "Miễn phí để bắt đầu", "Dùng trên mọi điện thoại"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-forest-3" strokeWidth={2.6} /> {t}
                </li>
              ))}
            </ul>
          </div>

          <PhoneStage />
        </div>
      </header>

      {/* STATS */}
      <div className="mx-auto max-w-[1180px] px-6">
        <div className={cn(card, "-mt-6 grid grid-cols-2 lg:grid-cols-4")}>
          {[
            { b: "0", s: "app khách phải cài" },
            { b: "Realtime", s: "đơn tới bếp ngay lập tức" },
            { b: "∞", s: "đợt gọi thêm mỗi bàn" },
            { b: "58/80", s: "mm — in bill mọi máy POS" },
          ].map((x, i) => (
            <div key={x.s} className={cn("px-5 py-6 sm:px-[30px] sm:py-7", i > 0 && "border-line lg:border-l", i % 2 === 1 && "border-l", i >= 2 && "border-t lg:border-t-0")}>
              <b className="block font-display text-3xl font-extrabold sm:text-[40px] tracking-[-0.03em]">{x.b}</b>
              <span className="text-sm text-ink-soft">{x.s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CHO KHÁCH */}
      <section id="how" className="mx-auto max-w-[1180px] scroll-mt-20 px-6 pt-28">
        <SectionHead kicker="Cho khách" title="Ba chạm là xong bữa." desc="Khách tự gọi, tự theo dõi, tự thanh toán. Nhân viên chỉ việc mang món ra." />
        <ol className="grid gap-5 md:grid-cols-3">
          {[
            { Icon: QrCode, t: "Quét QR trên bàn", d: "Menu có ảnh hiện ngay, chọn size, mức đường, topping tùy thích.", c: "bg-coral-soft text-tomato" },
            { Icon: Zap, t: "Gọi thêm thoải mái", d: "Bao nhiêu đợt cũng được — tất cả cộng dồn vào một hóa đơn của bàn.", c: "bg-forest-soft text-forest-3" },
            { Icon: Wallet, t: "Bấm tính tiền", d: "Tiền mặt hoặc VietQR điền sẵn số tiền. Không cần đợi bill giấy.", c: "bg-[#efeaff] text-[#6a4fe0]" },
          ].map(({ Icon, t, d, c }, i) => (
            <li key={t} className={cn(card, "relative overflow-hidden p-7 transition duration-200 hover:-translate-y-1 hover:shadow-[0_12px_32px_-12px_rgb(16_24_20/0.14)]")}>
              <span aria-hidden className="absolute -top-3.5 right-[18px] font-display text-8xl font-extrabold text-canvas">
                0{i + 1}
              </span>
              <span className={cn("relative grid size-[52px] place-items-center rounded-2xl", c)}>
                <Icon className="size-6" />
              </span>
              <h3 className="relative mt-[22px] mb-2 text-2xl font-bold">{t}</h3>
              <p className="relative leading-relaxed text-ink-soft">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CHO CHỦ QUÁN */}
      <section id="features" className="mx-auto max-w-[1180px] scroll-mt-20 px-6 pt-28">
        <SectionHead kicker="Cho chủ quán" title="Mọi thứ quán cần, trong một màn hình." desc="Bớt chạy bàn, bớt nhầm đơn, nắm doanh thu theo từng ngày." />
        <div className="grid gap-5 lg:grid-cols-6">
          {/* Bếp */}
          <div className="rounded-[28px] bg-forest p-7 text-white lg:col-span-4 lg:row-span-2">
            <span className="mb-4 inline-block rounded-full bg-white/12 px-2.5 py-1 text-xs font-bold">Màn hình bếp</span>
            <h3 className="mb-2 text-[22px] font-bold">Đơn mới hiện lên tức thì, có chuông báo</h3>
            <p className="leading-relaxed text-white/70">Chuyển trạng thái từng món — khách thấy cập nhật ngay trên điện thoại.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                { h: "Chờ xác nhận", n: 3, k: [{ b: "Bàn 3 · vừa xong", t: "Bánh tráng trộn", hot: true }, { b: "Bàn 7", t: "Trà chanh x3" }] },
                { h: "Đang làm", n: 2, k: [{ b: "Bàn 3", t: "Cà phê muối" }, { b: "Bàn 5", t: "Mì cay cấp 2" }] },
                { h: "Đã xong", n: 5, k: [{ b: "Bàn 3", t: "Trà sữa x2" }, { b: "Bàn 1", t: "Bạc xỉu" }] },
              ].map((col) => (
                <div key={col.h} className="rounded-[18px] bg-white/6 p-3" aria-hidden>
                  <p className="mb-2.5 flex justify-between text-xs font-semibold opacity-70">
                    {col.h} <span>{col.n}</span>
                  </p>
                  {col.k.map((k) => (
                    <div key={k.t} className={cn("mb-2 rounded-xl p-2.5 text-[13px]", "hot" in k ? "bg-lime text-forest" : "bg-white/10")}>
                      <b className="mb-0.5 block text-xs font-semibold opacity-70">{k.b}</b>
                      {k.t}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* VietQR */}
          <div className="rounded-[28px] bg-coral-soft p-7 lg:col-span-2 lg:row-span-2">
            <h3 className="mb-2 text-[22px] font-bold">VietQR điền sẵn số tiền</h3>
            <p className="text-[15px] leading-relaxed text-ink-soft">Khách quét là chuyển đúng số tiền, đối soát dễ dàng.</p>
            <div className="mx-auto mt-7 mb-[18px] size-[150px] rounded-[20px] bg-paper p-3.5 shadow-[0_12px_32px_-12px_rgb(16_24_20/0.14)]" aria-hidden>
              <div className="grid h-full grid-cols-9 gap-0.5">
                {QR_PATTERN.join("").split("").map((v, i) => (
                  <i key={i} className={cn("rounded-[2px]", v === "1" && "bg-ink")} />
                ))}
              </div>
            </div>
            <p className="text-center font-display text-[30px] font-extrabold">
              205.000đ
              <small className="block font-sans text-[13px] font-medium text-ink-soft">Bàn 3 · Quán Chill</small>
            </p>
          </div>

          {/* Báo cáo */}
          <div className={cn(card, "p-7 lg:col-span-3")}>
            <h3 className="mb-2 text-[22px] font-bold">Báo cáo doanh thu 14 ngày</h3>
            <p className="text-[15px] leading-relaxed text-ink-soft">Món bán chạy, tiền mặt vs chuyển khoản theo từng ngày.</p>
            <div className="mt-[22px] flex h-[110px] items-end gap-2" aria-hidden>
              {REVENUE_BARS.map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} className={cn("flex-1 rounded-t-lg rounded-b", h >= 85 ? "bg-forest-3" : "bg-forest-soft")} />
              ))}
            </div>
          </div>

          {/* In bill */}
          <div className={cn(card, "p-7 lg:col-span-3")}>
            <h3 className="mb-2 text-[22px] font-bold">In bill trên mọi máy POS</h3>
            <p className="text-[15px] leading-relaxed text-ink-soft">Máy in nhiệt 58/80mm qua LAN, USB hay Bluetooth.</p>
            <div className="mt-5 rounded-2xl border border-dashed border-[#cfd3cd] bg-canvas p-4 font-mono text-xs leading-[1.8]" aria-hidden>
              <div className="flex justify-between"><span>Trà sữa đường đen x2</span><span>70.000</span></div>
              <div className="flex justify-between"><span>Cà phê muối x1</span><span>35.000</span></div>
              <div className="mt-1.5 flex justify-between border-t border-dashed border-[#cfd3cd] pt-1.5 font-bold"><span>TỔNG</span><span>205.000</span></div>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {["Xprinter", "Epson TM", "Sunmi", "ESC/POS"].map((p) => (
                <span key={p} className="rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-semibold">{p}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <div className="mx-auto max-w-[1180px] px-6 pt-28">
        <div id="cta" className="relative isolate scroll-mt-20 overflow-hidden rounded-[40px] bg-forest px-6 py-14 text-center text-white sm:px-14 sm:py-20">
          <div aria-hidden className="absolute -top-52 -right-32 -z-10 size-[520px] bg-[radial-gradient(closest-side,rgb(198_241_107/0.35),transparent)]" />
          <div aria-hidden className="absolute -bottom-64 -left-40 -z-10 size-[520px] bg-[radial-gradient(closest-side,rgb(255_90_54/0.35),transparent)]" />
          <h2 className="text-[clamp(36px,5vw,60px)] leading-[1.02] font-extrabold">
            Mở quán của bạn
            <br />
            chỉ trong vài phút.
          </h2>
          <p className="mx-auto mt-[18px] mb-[34px] max-w-[520px] leading-relaxed opacity-75">
            Tạo menu, in mã QR dán lên bàn, và bắt đầu nhận đơn. Miễn phí để bắt đầu.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/register-owner" className={btn("lime", "lg")}>
              Đăng ký mở quán <ArrowRight className="size-[18px]" />
            </Link>
            {demo ? (
              <Link href="/t/dev-ban-1" className={btn("outline", "lg")}>Xem demo</Link>
            ) : (
              <Link href="/login" className={btn("outline", "lg")}>Đăng nhập</Link>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <footer className="mt-20 border-t border-line pt-14 pb-10">
        <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-8 px-6 lg:grid-cols-[1.5fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <HomeLogo />
            <p className="mt-3.5 max-w-[280px] text-sm leading-relaxed text-ink-soft">Gọi món bằng QR cho quán cà phê, trà sữa và quán ăn Việt.</p>
          </div>
          <div>
            <h6 className="mb-3.5 text-[13px] font-bold">Sản phẩm</h6>
            <ul className="flex flex-col gap-2.5 text-sm text-ink-soft">
              <li><a href="#how" className="hover:text-ink">Cách hoạt động</a></li>
              <li><a href="#features" className="hover:text-ink">Tính năng</a></li>
            </ul>
          </div>
          <div>
            <h6 className="mb-3.5 text-[13px] font-bold">Tài khoản</h6>
            <ul className="flex flex-col gap-2.5 text-sm text-ink-soft">
              <li><Link href="/login" className="hover:text-ink">Đăng nhập</Link></li>
              <li><Link href="/register-owner" className="hover:text-ink">Mở quán</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 flex max-w-[1180px] justify-between border-t border-line px-6 pt-6 text-[13px] text-ink-soft">
          <span>© {new Date().getFullYear()} QuétLàOrder</span>
          <span>Made with trà sữa</span>
        </div>
      </footer>
    </div>
  );
}

function SectionHead({ kicker, title, desc }: { kicker: string; title: string; desc: string }) {
  return (
    <div className="mb-12 flex flex-col items-start justify-between gap-5 md:flex-row md:items-end md:gap-10">
      <div>
        <span className="mb-3.5 block text-[13px] font-bold tracking-[0.12em] text-tomato uppercase">{kicker}</span>
        <h2 className="max-w-[640px] text-[clamp(34px,4vw,52px)] leading-[1.04] font-extrabold tracking-[-0.025em]">{title}</h2>
      </div>
      <p className="max-w-[380px] leading-relaxed text-ink-soft">{desc}</p>
    </div>
  );
}

function PhoneStage() {
  const floatCls = "absolute z-10 flex animate-bob items-center gap-2.5 rounded-[18px] bg-paper px-3.5 py-3 shadow-[0_12px_32px_-12px_rgb(16_24_20/0.18)]";
  return (
    <div className="relative mx-auto h-[600px] w-full max-w-[440px]" aria-hidden>
      <div className={cn(floatCls, "top-2 -left-2.5 sm:-left-6")}>
        <span className="grid size-9 place-items-center rounded-[11px] bg-coral-soft text-tomato"><BellRing className="size-[18px]" /></span>
        <div className="text-[13px]"><b className="block">Bàn 3 vừa gọi món</b><span className="text-xs text-ink-soft">2 món · 89.000đ</span></div>
      </div>
      <div className={cn(floatCls, "top-[300px] -right-1 [animation-delay:-2s] sm:-right-6")}>
        <span className="grid size-9 place-items-center rounded-[11px] bg-forest-soft text-forest-3"><Check className="size-[18px]" strokeWidth={2.6} /></span>
        <div className="text-[13px]"><b className="block">Đã thanh toán</b><span className="text-xs text-ink-soft">VietQR · 245.000đ</span></div>
      </div>
      <div className={cn(floatCls, "bottom-[60px] left-0 [animation-delay:-3.5s] sm:-left-2")}>
        <span className="grid size-9 place-items-center rounded-[11px] bg-[#fff4d6] text-[#a06a00]"><ChefHat className="size-[18px]" /></span>
        <div className="text-[13px]"><b className="block">Bếp đang làm</b><span className="text-xs text-ink-soft">Cà phê muối</span></div>
      </div>

      <div className="absolute top-0 left-1/2 h-[600px] w-[300px] -translate-x-1/2 rounded-[46px] bg-[#0c0f0e] p-2.5 shadow-[0_30px_80px_-24px_rgb(4_52_44/0.35)]">
        <div className="flex h-full flex-col overflow-hidden rounded-[37px] bg-canvas">
          <div className="mx-auto mt-2.5 mb-1.5 h-[26px] w-24 rounded-full bg-[#0c0f0e]" />
          <div className="px-[18px] pt-2 pb-3.5">
            <small className="text-[11px] font-semibold tracking-[0.06em] text-ink-soft uppercase">Quán Chill · Bàn 3</small>
            <p className="flex items-center justify-between font-display text-[22px] font-extrabold">
              Hóa đơn của bạn
              <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-2 py-0.5 font-sans text-[11px] font-bold text-forest-3">
                <span className="size-1.5 animate-pulse rounded-full bg-[#1aa37a]" /> Live
              </span>
            </p>
          </div>
          <div className="flex gap-1.5 overflow-hidden px-[18px] pb-3">
            {["Tất cả", "Trà sữa", "Cà phê", "Ăn vặt"].map((c, i) => (
              <span key={c} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap", i === 0 ? "border-forest bg-forest text-white" : "border-line bg-paper")}>
                {c}
              </span>
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-2.5 px-3.5">
            {ORDER_ITEMS.map((it) => (
              <div key={it.n} className="flex items-center gap-2.5 rounded-[18px] bg-paper p-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
                <div className={cn("size-[52px] flex-none rounded-[13px] bg-linear-135", it.g)} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13px]">{it.n}</b>
                  <span className="text-xs text-ink-soft">{it.q}</span>
                </div>
                <span className={cn("rounded-full px-2 py-1 text-[10px] font-bold whitespace-nowrap", STATUS[it.s].cls)}>{STATUS[it.s].label}</span>
              </div>
            ))}
          </div>
          <div className="m-3 flex items-center justify-between rounded-[22px] bg-forest p-3.5 text-white">
            <div>
              <small className="block text-[11px] opacity-70">Tổng cộng</small>
              <b className="font-display text-xl">205.000đ</b>
            </div>
            <span className="rounded-full bg-lime px-3.5 py-2.5 text-[13px] font-bold text-forest">Tính tiền</span>
          </div>
        </div>
      </div>
    </div>
  );
}
