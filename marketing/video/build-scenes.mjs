// Dựng các cảnh video giới thiệu QuétLàOrder dưới dạng HTML rồi chụp thành PNG bằng Chrome headless.
// Chạy: node marketing/video/build-scenes.mjs            → khổ ngang 1920x1080 (thư mục scenes/)
//       node marketing/video/build-scenes.mjs vertical   → khổ dọc 1080x1920 cho TikTok/Reels (scenes-vertical/)
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const VERTICAL = process.argv[2] === "vertical";
const [W, H] = VERTICAL ? [1080, 1920] : [1920, 1080];

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, "..", "screenshots");
const outDir = join(here, VERTICAL ? "scenes-vertical" : "scenes");
mkdirSync(outDir, { recursive: true });

// Bố cục dọc: chữ ở trên, hình ở dưới; chừa ~300px đáy và lề phải cho nút/ chú thích của TikTok/Reels
const verticalCss = `
html,body{width:1080px;height:1920px}
.stage{flex-direction:column;align-items:stretch;justify-content:center;padding:150px 70px 300px!important;gap:56px!important}
.stage:has(> .phone),.stage:has(> .phones),.stage:has(> .laptop){justify-content:flex-start;padding-top:170px!important}
.stage:has(> .phone) .col,.col{flex:none}
.center{align-items:center}
.eyebrow{font-size:28px;padding:12px 24px}
h1{font-size:88px}
h2{font-size:76px;margin-top:20px}
.num{font-size:124px;margin-top:26px}
p.lead{font-size:40px;max-width:none;clear:both;margin-top:24px}
.phone{width:400px;height:866px;border-radius:60px;padding:13px;align-self:center}
.phone .scr{border-radius:50px}
.phone .sb{height:56px;font-size:19px;padding:6px 34px 0}
.phone:after{top:24px;width:116px;height:30px}
.phones{align-self:center;gap:24px}
.phones .phone{width:400px;height:866px}
.phones .phone:nth-child(2){transform:translateY(40px) rotate(3deg)}
.laptop{width:1000px;height:860px;align-self:center;display:flex;flex-direction:column}
.laptop img{flex:1;min-height:0;object-fit:cover;object-position:34% 0}
.brand{flex-direction:column;gap:36px}
.brand .logo{width:150px;height:150px;border-radius:40px}.brand .logo svg{width:88px;height:88px}
.brand > div:last-child{font-size:140px!important}
.center h2{font-size:64px!important}
.chip{font-size:32px;padding:16px 30px}
.list div{font-size:40px;padding:30px 32px}
.grid{grid-template-columns:repeat(2,1fr);gap:26px;margin-top:50px}
.card{padding:40px 34px}
.card .ic{width:84px;height:84px}
.card h3{font-size:38px}
.card p{font-size:28px}
.steps{flex-direction:column;gap:26px;margin-top:56px}
.step{display:flex;align-items:center;gap:34px;padding:40px}
.step h3{margin-top:0;font-size:42px}
.chips{justify-content:center}
.v .stage.center h1{font-size:100px!important}
.v .stage:not(.center) .brand{align-items:flex-start}
.v .stage:not(.center) .brand > div:last-child{font-size:96px!important}
.v .stage:not(.center) .brand .logo{width:120px;height:120px}
`;

const img = (name) => pathToFileURL(join(shots, name)).href;
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";

const css = `
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden}
body{font-family:'Be Vietnam Pro',sans-serif;background:#f4f3ef;color:#1d1c1a;-webkit-font-smoothing:antialiased}
.dark{background:radial-gradient(1200px 800px at 80% 20%,#0f6e56 0%,#085041 35%,#04342c 75%);color:#fff}
.stage{position:absolute;inset:0;display:flex;align-items:center;padding:0 120px;gap:90px}
.col{flex:1;min-width:0}
.stage:has(> .phone){justify-content:center;gap:200px}
.stage:has(> .phone) .col{flex:0 1 820px}
.eyebrow{display:inline-flex;align-items:center;gap:12px;font-weight:700;font-size:24px;letter-spacing:.08em;text-transform:uppercase;color:#0f6e56;background:#e1f5ee;padding:12px 22px;border-radius:999px}
.dark .eyebrow{background:rgba(198,241,107,.15);color:#c6f16b}
.num{font-weight:900;font-size:120px;line-height:1;color:#ff5a36;margin-top:36px}
h1{font-weight:800;font-size:84px;line-height:1.08;letter-spacing:-.02em;margin-top:22px}
h2{font-weight:800;font-size:72px;line-height:1.1;letter-spacing:-.02em;margin-top:22px}
p.lead{font-size:34px;line-height:1.5;color:#6b6a64;margin-top:28px;max-width:760px}
.dark p.lead{color:rgba(255,255,255,.78)}
.hl{color:#ff5a36}
.lime{color:#c6f16b}
.phone{width:410px;height:888px;border-radius:64px;background:#111;padding:14px;box-shadow:0 50px 90px -30px rgba(4,52,44,.45),0 0 0 2px #2a2a2a inset;position:relative;flex:none}
.phone .scr{width:100%;height:100%;border-radius:50px;overflow:hidden;background:#f4f3ef;display:flex;flex-direction:column}
.phone .sb{flex:none;height:58px;display:flex;align-items:center;justify-content:space-between;padding:6px 34px 0;font-weight:700;font-size:19px;color:#1d1c1a}
.phone .sb em{font-style:normal;letter-spacing:2px;font-size:15px}
.phone img{width:100%;flex:1;min-height:0;object-fit:cover;object-position:top;display:block}
.phone:after{content:"";position:absolute;top:26px;left:50%;transform:translateX(-50%);width:118px;height:32px;background:#111;border-radius:20px}
.phones{display:flex;gap:44px;align-items:center;flex:none}
.phones .phone:nth-child(2){transform:translateY(50px) rotate(3deg)}
.phones .phone:nth-child(1){transform:rotate(-3deg)}
.laptop{flex:none;width:1180px;border-radius:22px;background:#fff;box-shadow:0 60px 110px -40px rgba(4,52,44,.5),0 0 0 1px #e7e9e5;overflow:hidden}
.laptop .bar{height:46px;background:#ecebe6;display:flex;align-items:center;gap:10px;padding:0 20px}
.laptop .bar i{width:14px;height:14px;border-radius:50%;background:#ff5f57;display:block}
.laptop .bar i:nth-child(2){background:#febc2e}.laptop .bar i:nth-child(3){background:#28c840}
.laptop .bar span{margin-left:18px;flex:1;height:26px;border-radius:8px;background:#fff;font-size:15px;color:#8a8984;display:flex;align-items:center;padding-left:14px}
.laptop img{width:100%;display:block}
.brand{display:flex;align-items:center;gap:22px}
.logo{width:110px;height:110px;border-radius:30px;background:#ff5a36;display:grid;place-items:center;box-shadow:0 20px 40px -14px rgba(255,90,54,.6)}
.logo svg{width:64px;height:64px}
.chips{display:flex;flex-wrap:wrap;gap:16px;margin-top:40px}
.chip{font-size:26px;font-weight:600;padding:14px 26px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff}
.list{margin-top:44px;display:flex;flex-direction:column;gap:24px}
.list div{display:flex;align-items:center;gap:24px;font-size:38px;font-weight:600;background:#fff;border-radius:26px;padding:26px 34px;box-shadow:0 1px 2px rgba(16,24,20,.04),0 12px 32px -16px rgba(16,24,20,.16)}
.list b{flex:none;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:#faece7;color:#d83a17}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-top:56px}
.card{background:#fff;border-radius:30px;padding:40px 38px;box-shadow:0 1px 2px rgba(16,24,20,.04),0 12px 32px -16px rgba(16,24,20,.16)}
.card .ic{width:70px;height:70px;border-radius:22px;display:grid;place-items:center;font-size:36px;margin-bottom:24px}
.card h3{font-size:34px;font-weight:800;line-height:1.2}
.card p{font-size:24px;color:#6b6a64;margin-top:10px;line-height:1.45}
.steps{display:flex;gap:30px;margin-top:60px}
.step{flex:1;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:30px;padding:40px}
.step .n{width:72px;height:72px;border-radius:50%;background:#c6f16b;color:#04342c;font-weight:900;font-size:36px;display:grid;place-items:center}
.step h3{font-size:36px;font-weight:700;margin-top:28px;line-height:1.3}
.center{flex-direction:column;justify-content:center;text-align:center}
`;

const logo = `<div class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg></div>`;
const phone = (f) => `<div class="phone"><div class="scr"><div class="sb"><span>9:41</span><em>▮▮▮ ◔</em></div><img src="${img(f)}"></div></div>`;
// Icon nét mảnh kiểu lucide, thay cho emoji (emoji trên Windows hiển thị không đẹp)
const icon = (color, paths) => `<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const ICONS = {
  phone: icon("#0f6e56", '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  laptop: icon("#b7791f", '<rect x="4" y="4" width="16" height="11" rx="2"/><path d="M2 19h20"/>'),
  users: icon("#5b4fd6", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
  check: icon("#d83a17", '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 2.7 2.7L16.5 9.5"/>'),
  bank: icon("#0f6e56", '<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>'),
  lock: icon("#2f6db3", '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
};
const laptop = (f) => `<div class="laptop"><div class="bar"><i></i><i></i><i></i><span>quetlaorder · quản lý quán</span></div><img src="${img(f)}"></div>`;

const scenes = [
  ["01-intro", "dark", `<div class="stage center">
    <div class="brand">${logo}<div style="font-weight:900;font-size:120px;letter-spacing:-.03em">QuétLà<span class="lime">Order</span></div></div>
    <h2 style="margin-top:46px;font-weight:700;font-size:58px">Gọi món tại bàn bằng mã QR</h2>
    <div class="chips" style="justify-content:center"><span class="chip">Quán ăn</span><span class="chip">Quán nước</span><span class="chip">Cà phê · Trà sữa</span><span class="chip">Quán nhậu</span></div>
  </div>`],
  ["02-van-de", "", `<div class="stage"><div class="col">
    <span class="eyebrow">Giờ cao điểm</span>
    <h1>Quán đông, nhân viên<br><span class="hl">chạy không kịp?</span></h1>
    <div class="list" style="max-width:1300px">
      <div><b>✕</b>Khách vẫy tay gọi mãi không ai tới</div>
      <div><b>✕</b>Ghi order sai món, sót món, nhầm bàn</div>
      <div><b>✕</b>Cuối ngày lại ngồi cộng sổ, đối tiền</div>
    </div></div></div>`],
  ["03-giai-phap", "dark", `<div class="stage center">
    <h1 style="font-size:104px">Khách quét QR là gọi món.</h1>
    <h1 style="font-size:104px" class="lime">Quán chỉ việc làm.</h1>
    <p class="lead" style="max-width:1100px;margin:40px auto 0">Không cần tải app · Không cần mua thiết bị mới</p>
  </div>`],
  ["04-khach-menu", "", `<div class="stage"><div class="col">
    <span class="eyebrow">Dành cho khách</span>
    <div class="num">01</div>
    <h2>Quét QR trên bàn,<br>xem menu có hình</h2>
    <p class="lead">Mở bằng camera điện thoại. Không cần tải app, không cần đăng ký.</p>
  </div><div class="phones">${phone("khach-hang-mobile-01-menu.png")}${phone("khach-hang-mobile-04-menu-tra-sua.png")}</div></div>`],
  ["05-khach-chon-mon", "", `<div class="stage"><div class="col">
    <span class="eyebrow">Dành cho khách</span>
    <div class="num">02</div>
    <h2>Chọn món, ghi chú<br>cho quán</h2>
    <p class="lead">“Ít đá, không hành”… bấm <b style="color:#ff5a36">Thêm</b> là món bay thẳng vào bếp.</p>
  </div>${phone("khach-hang-mobile-02-chi-tiet-mon.png")}</div>`],
  ["06-khach-hoa-don", "", `<div class="stage"><div class="col">
    <span class="eyebrow">Dành cho khách</span>
    <div class="num">03</div>
    <h2>Theo dõi món,<br>gọi thêm, tính tiền</h2>
    <p class="lead">Biết món nào đang chờ, đang làm, đã xong. Gọi thêm bao nhiêu lần cũng cộng vào <b>1 hóa đơn</b>. Trả tiền mặt hoặc <b>VietQR</b>.</p>
  </div>${phone("khach-hang-mobile-03-hoa-don.png")}</div>`],
  ["07-quan-bep", "", `<div class="stage" style="gap:60px;padding:0 90px 0 110px"><div class="col">
    <span class="eyebrow">Dành cho chủ quán</span>
    <h2>Màn hình bếp<br><span class="hl">realtime</span></h2>
    <p class="lead">Có đơn mới là chuông kêu. Bấm <b>Nhận làm → Xong</b>, khách thấy ngay.</p>
  </div>${laptop("quan-ly-desktop-02-man-hinh-bep.jpg")}</div>`],
  ["08-quan-so-do-ban", "", `<div class="stage" style="gap:60px;padding:0 90px 0 110px"><div class="col">
    <span class="eyebrow">Dành cho chủ quán</span>
    <h2>Sơ đồ bàn<br>nhìn là biết</h2>
    <p class="lead">Bàn nào trống, bàn nào có khách, đang bao nhiêu tiền.</p>
  </div>${laptop("quan-ly-desktop-03-so-do-ban.jpg")}</div>`],
  ["09-quan-qr", "", `<div class="stage" style="gap:60px;padding:0 90px 0 110px"><div class="col">
    <span class="eyebrow">Dành cho chủ quán</span>
    <h2>In QR bàn<br>trong vài phút</h2>
    <p class="lead">Thêm bàn, bấm <b>In tất cả</b>, dán lên bàn là xong.</p>
  </div>${laptop("quan-ly-desktop-04-ma-qr-ban.jpg")}</div>`],
  ["10-quan-menu", "", `<div class="stage" style="gap:60px;padding:0 90px 0 110px"><div class="col">
    <span class="eyebrow">Dành cho chủ quán</span>
    <h2>Quản lý menu<br>dễ dàng</h2>
    <p class="lead">Thêm món, ảnh, giá, tùy chọn. Món hết thì tắt ngay.</p>
  </div>${laptop("quan-ly-desktop-05-quan-ly-menu.jpg")}</div>`],
  ["11-loi-ich", "", `<div class="stage"><div class="col">
    <span class="eyebrow">Vì sao chọn QuétLàOrder</span>
    <div class="grid">
      <div class="card"><div class="ic" style="background:#e1f5ee">${ICONS.phone}</div><h3>Không cần tải app</h3><p>Khách quét là dùng</p></div>
      <div class="card"><div class="ic" style="background:#fdeccd">${ICONS.laptop}</div><h3>Dùng máy sẵn có</h3><p>Điện thoại, máy tính bảng, laptop</p></div>
      <div class="card"><div class="ic" style="background:#ecebfb">${ICONS.users}</div><h3>Giảm người order</h3><p>Nhân viên tập trung phục vụ</p></div>
      <div class="card"><div class="ic" style="background:#faece7">${ICONS.check}</div><h3>Không sai, không sót</h3><p>Đơn đi thẳng từ khách vào bếp</p></div>
      <div class="card"><div class="ic" style="background:#e1f5ee">${ICONS.bank}</div><h3>Tiền về thẳng quán</h3><p>VietQR, không qua trung gian</p></div>
      <div class="card"><div class="ic" style="background:#dbeafb">${ICONS.lock}</div><h3>An toàn dữ liệu</h3><p>Mỗi quán tách biệt, giá tính ở máy chủ</p></div>
    </div></div></div>`],
  ["12-bat-dau", "dark", `<div class="stage"><div class="col">
    <div class="brand">${logo}<div style="font-weight:900;font-size:72px;letter-spacing:-.02em">QuétLà<span class="lime">Order</span></div></div>
    <h1 style="margin-top:46px">Bắt đầu chỉ với <span class="lime">3 bước</span></h1>
    <div class="steps">
      <div class="step"><div class="n">1</div><h3>Đăng ký tài khoản chủ quán</h3></div>
      <div class="step"><div class="n">2</div><h3>Nhập menu và tài khoản ngân hàng</h3></div>
      <div class="step"><div class="n">3</div><h3>In QR dán lên bàn — nhận order ngay</h3></div>
    </div></div></div>`],
];

const profile = join(tmpdir(), "quetlaorder-video-chrome");
for (const [name, cls, body] of scenes) {
  const html = join(outDir, `${name}.html`);
  writeFileSync(html, `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${css}${VERTICAL ? verticalCss : ""}</style></head><body class="${cls}${VERTICAL ? " v" : ""}">${body}</body></html>`);
  const png = join(outDir, `${name}.png`);
  execFileSync(CHROME, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
    `--user-data-dir=${profile}`, `--window-size=${W},${H}`, "--force-device-scale-factor=1",
    "--virtual-time-budget=8000", `--screenshot=${png}`, pathToFileURL(html).href,
  ], { stdio: "ignore" });
  console.log("ok", name);
}
