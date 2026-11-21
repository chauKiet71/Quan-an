# Máy in hóa đơn cho quán — nghiên cứu & hướng dẫn kết nối

Tài liệu này tóm tắt các loại máy in hóa đơn (máy in nhiệt / máy POS) hay gặp ở Việt Nam, cách
chúng kết nối, và app gọi món của mình in được tới chúng bằng cách nào. Phần cuối là hướng dẫn
từng bước cho chủ quán.

> Cài đặt máy in nằm ở **Chủ quán → Cài đặt → Máy in**. Cài đặt lưu **riêng cho từng máy**
> (máy tính / điện thoại / máy POS) vì mỗi quầy có thể nối một máy in khác.

---

## 1. Các hãng và dòng máy hay gặp

| Hãng | Dòng phổ biến | Khổ | Kết nối thường có | Ghi chú |
|---|---|---|---|---|
| **Xprinter** (TQ) | XP-58IIH, XP-365B, XP-N160II, XP-Q200, XP-Q260, XP-80C, XP-T80 | 58 / 80 | USB, USB+LAN, USB+Bluetooth, USB+Wi-Fi | Rẻ, rất phổ biến ở quán nhỏ. ESC/POS. Bảng mã tiếng Việt không đồng đều giữa các đời máy. |
| **Epson TM** (Nhật) | TM-T82, TM-T82III, TM-T88V/VI/VII, TM-T81, TM-m30 | 80 (TM-T82 có bản 58) | USB, LAN, Serial, Wi-Fi/Bluetooth (TM-m30) | "Chuẩn gốc" của ESC/POS. Có bảng mã **WPC1258 = 52** và **TCVN-3 = 30/31**. Bền, đắt hơn. |
| **Sunmi** | V2/V2s/V2 Pro (cầm tay), T2/T2s/T2 mini, D2 mini (để bàn) | 58 (cầm tay), 80 (T2) | **Máy in gắn sẵn** trong máy POS Android | Máy in trong máy hiện ra như máy Bluetooth ảo tên **"InnerPrinter"**, nhận ESC/POS. Trang web không gọi thẳng được, phải qua app Android (RawBT…). |
| **Bixolon** (Hàn) | SRP-350III, SRP-330II, SRP-E300, SPP-R200III (cầm tay) | 58 / 80 | USB, LAN, Serial, Bluetooth | ESC/POS tương thích Epson, có bảng mã tiếng Việt trên đời mới. |
| **Star Micronics** (Nhật) | TSP143/TSP100 (futurePRNT), TSP650II, mC-Print3, SM-L200 | 58 / 80 | USB, LAN, Bluetooth | Dùng **StarPRNT / Star Line**, *không phải* ESC/POS. TSP100 chỉ in raster qua driver. Một số đời (TSP650II, mC-Print3) bật được chế độ giả lập ESC/POS. |
| **Gprinter** (TQ) | GP-58130IVC, GP-L80180I, GP-C80250 | 58 / 80 | USB, LAN, Bluetooth | Tương tự Xprinter. |
| **Antech** (thương hiệu VN, OEM TQ) | AP-58, AP-80, AP-250 | 58 / 80 | USB, LAN, Bluetooth | ESC/POS, bán kèm phần mềm bán hàng Việt. |
| **Máy POS Android có máy in sẵn** | Sunmi, iMin (D1/D4/Swift), PAX A920, Telpo, máy "POS 2 màn hình" không thương hiệu | 58 / 80 | Máy in nội bộ (AIDL/serial), thường có cả Bluetooth ảo | Mỗi hãng có SDK riêng; cách chung nhất cho web app là app **RawBT** (hỗ trợ Sunmi, iMin… và Bluetooth ảo "InnerPrinter"). |

Ngoài ra còn các **máy in mini cầm tay Bluetooth** (khổ 58, giá 300–600k, nhãn "PT-210",
"MTP-II", "Goojprt"…) — hầu hết dùng **Bluetooth Low Energy (BLE)** hoặc Bluetooth cổ điển, nhận ESC/POS.

## 2. Kiểu kết nối

| Kiểu | Mô tả | Hay gặp ở |
|---|---|---|
| **USB** | Cắm vào máy tính. Windows cần cài driver hãng (Xprinter driver, Epson APD…) để in qua hộp thoại. Về mặt USB, máy thuộc lớp *Printer* (class 7) hoặc lớp của hãng, gửi dữ liệu qua cổng bulk OUT. | Gần như mọi máy. |
| **LAN / Wi-Fi** | Máy có địa chỉ IP (in ra bằng cách giữ nút FEED khi bật). Nhận lệnh thô qua **TCP cổng 9100** (RAW/JetDirect); nhiều máy có thêm LPR (515), IPP hoặc trang web cấu hình. | Máy 80mm để bếp/quầy. |
| **Bluetooth cổ điển (SPP)** | Ghép đôi trong hệ điều hành, hiện thành **cổng COM** (Windows) hoặc `/dev/rfcomm` (Linux). | Máy mini, Xprinter bản BT, InnerPrinter của Sunmi. |
| **Bluetooth Low Energy (BLE)** | Không cần ghép đôi, ghi dữ liệu vào một *characteristic* GATT (vd service `18f0`, `e7810a71…`, `49535343…`). | Máy mini đời mới. Nhiều máy có cả hai kiểu. |
| **Serial RS-232** | Cổng COM thật, tốc độ 9600/19200/38400/115200. | Epson, Bixolon đời cũ. |
| **Máy in gắn sẵn trong POS Android** | Không ra cổng ngoài; app gọi dịch vụ in của hãng (Sunmi AIDL `sendRAWData`) hoặc Bluetooth ảo. | Sunmi, iMin, PAX… |

## 3. Khổ giấy 58mm và 80mm

| Khổ | Vùng in | Số điểm (203 dpi) | Số cột chữ (font A 12×24) | Dùng cho |
|---|---|---|---|---|
| **58mm** | ~48mm | **384** điểm | **32** cột | Máy mini, cầm tay, máy POS Android |
| **80mm** | ~72mm | **576** điểm | **48** cột (font B: 64) | Máy để quầy, thường có dao cắt |

App dùng đúng các thông số này: hóa đơn in qua trình duyệt rộng 48/72mm; lệnh ESC/POS dàn chữ
32/48 cột; ảnh raster rộng 384/576 điểm.

## 4. Ngôn ngữ lệnh

- **ESC/POS** (Epson): chuẩn thực tế. Xprinter, Gprinter, Antech, Bixolon, Sunmi, iMin, máy mini…
  đều hiểu. Lệnh app dùng (chỉ các lệnh phổ biến nhất):
  `ESC @` khởi tạo · `ESC t n` bảng mã · `ESC a` căn lề · `ESC E` đậm · `GS !` cỡ chữ ·
  `ESC d` đẩy giấy · `GS V 66` cắt · `ESC p` mở két · `GS v 0` in ảnh raster · `GS ( k` mã QR.
- **StarPRNT / Star Line Mode** (Star Micronics): bộ lệnh khác hẳn. App **không** gửi StarPRNT;
  với máy Star dùng kết nối **Trình duyệt** (driver Star) hoặc bật chế độ giả lập ESC/POS nếu máy có.
- **TSPL/ZPL** là ngôn ngữ của máy in *tem nhãn*, không phải máy in hóa đơn — không hỗ trợ.

### In tiếng Việt có dấu

Đây là chỗ hay hỏng nhất khi gửi ESC/POS thẳng:

1. **Bảng mã WPC1258 (Windows-1258)**. Epson: `ESC t 52`. Xprinter/Gprinter: số khác nhau theo đời máy
   (hay thấy 27, có máy dùng 52 hoặc 30) — xem **trang tự kiểm tra** (tắt máy, giữ FEED, bật lên).
   CP1258 *không có đủ chữ dựng sẵn*: "ấ" phải gửi "â" + dấu sắc rời. Máy tốt in chồng dấu đẹp; máy rẻ
   in dấu lệch hoặc thành ký tự lạ.
2. **TCVN-3 (ABC)**: Epson `ESC t 30/31`, có đủ chữ thường dựng sẵn nhưng thiếu chữ hoa có dấu. App chưa hỗ trợ
   vì hiếm máy ngoài Epson có.
3. **Bỏ dấu** ("Pho bo tai"): luôn in được, nhanh nhất, nhưng khó đọc với tên món dài.
4. **In dạng ảnh raster** (`GS v 0`): trình duyệt vẽ phiếu bằng font của máy tính rồi gửi ảnh đen trắng.
   **Luôn đúng dấu trên mọi máy ESC/POS.** Dữ liệu lớn hơn (~20–60KB/phiếu) nên qua Bluetooth chậm hơn 1–3 giây.

→ App mặc định **in dạng ảnh**; người dùng có thể chuyển sang WPC1258 (nhập số bảng mã) hoặc không dấu.
Mã QR chuyển khoản mặc định cũng in dạng ảnh, vì `GS ( k` không có trên một số máy 58mm cũ.

## 5. Web app làm được gì với từng cách kết nối

| Cách | Hoạt động với | Ưu điểm | Nhược điểm |
|---|---|---|---|
| **Hộp thoại in của trình duyệt** (`window.print()`) | **Mọi máy đã cài driver** trên Windows/macOS/Linux, AirPrint/Mopria, dịch vụ in Android | Không cần gì thêm; tiếng Việt chuẩn (font máy tính); chạy trên mọi trình duyệt; máy Star cũng in được | Luôn hiện hộp thoại (trừ Chrome chạy `--kiosk-printing`); phải chỉnh khổ giấy/lề trong driver; không mở két / cắt giấy trực tiếp (do driver quyết định) |
| **WebUSB** | Máy USB, Chrome/Edge trên Windows, macOS, Linux, Android (OTG) | In thẳng, không hộp thoại, không cần driver; cắt giấy, mở két | **Windows**: nếu đã cài driver hãng, OS giữ thiết bị → lỗi "Access denied"; cần đổi driver sang **WinUSB** (Zadig) hoặc dùng agent. Không có trên Safari/Firefox; cần HTTPS |
| **Web Serial** | Cổng COM thật, USB-to-serial, **Bluetooth cổ điển đã ghép đôi** (hiện thành COM) — Chrome/Edge máy tính | Chạy tốt với Bluetooth SPP trên Windows; không hộp thoại | Không có trên Android/Safari/Firefox; phải chọn đúng baud; cần HTTPS |
| **Web Bluetooth (BLE)** | Máy in BLE — Chrome Android, Windows, macOS, ChromeOS | Điện thoại in thẳng qua Bluetooth, không cần app | Chỉ BLE (không dùng được Bluetooth cổ điển); thường phải bấm kết nối lại sau mỗi lần mở trình duyệt; không có trên iPhone; ghi từng gói nhỏ nên chậm |
| **Agent in cục bộ** (`tools/print-agent`) | **Máy in LAN/Wi-Fi cổng 9100**, máy USB đã cài driver (qua chia sẻ `\\localhost\TenMayIn`), thiết bị Linux | Dùng được mọi trình duyệt; máy in IP; không đụng driver; tự in phiếu bếp không hộp thoại | Phải cài Node.js và để agent chạy trên máy tính của quán. Trang HTTPS chỉ gọi được `http://127.0.0.1` (localhost), không gọi thẳng IP LAN khác được (mixed content) → agent nên chạy trên chính máy mở trang chủ quán |
| **RawBT (Android)** | Máy POS Android (Sunmi InnerPrinter, iMin…), máy Bluetooth/USB/LAN qua app RawBT | Cách đơn giản nhất cho máy POS Android có máy in sẵn | Phải cài app RawBT (bản miễn phí có giới hạn/quảng cáo); chỉ Android |

Không có cách nào "một phát ăn ngay" cho mọi máy, nên app có **nhiều bộ kết nối** và chọn trong Cài đặt.
Hộp thoại trình duyệt là mặc định vì chạy được với mọi máy có driver.

## 6. Cách app triển khai

```
src/lib/printer/
  encoding.ts    mã hóa tiếng Việt: bỏ dấu / WPC1258 (ghép dấu rời)
  escpos.ts      EscPosBuilder: lệnh ESC/POS, ảnh raster GS v 0, QR GS ( k, đóng gói ảnh 1-bit
  document.ts    mô tả phiếu độc lập máy in (hóa đơn, phiếu bếp, trang in thử) + dàn chữ 32/48 cột
  raster.ts      vẽ phiếu bằng canvas → ảnh đen trắng (chế độ "In dạng ảnh")
  transports.ts  bộ kết nối: WebUSB, Web Serial, Web Bluetooth, agent, RawBT
  client.ts      printTarget(): chọn đường in theo cài đặt
  config.ts      cài đặt máy in lưu localStorage theo từng máy
src/app/print/bills/[id]   trang hóa đơn cho hộp thoại trình duyệt (?w=58|80)
src/app/print/rounds/[id]  phiếu bếp cho hộp thoại trình duyệt
src/app/print/test         trang in thử
src/app/api/owner/bills/[id]/receipt   dữ liệu hóa đơn (JSON) để dựng ESC/POS
src/app/api/owner/rounds/[id]/ticket   dữ liệu phiếu bếp (JSON)
tools/print-agent/print-agent.mjs      agent in LAN (Node, không thư viện)
```

- Nút **In hóa đơn** ở trang hóa đơn và nút **In thử** ở Cài đặt đều đi qua `printTarget()`.
- **Tự in phiếu bếp**: sự kiện realtime `round_added` có kèm `roundId`; máy đang mở trang chủ quán và bật
  tùy chọn sẽ tự in. Nhiều tab dùng Web Locks + đánh dấu localStorage để mỗi đợt chỉ in một lần.
- Unit test lệnh ESC/POS: `npm run test:unit` (không cần database).

---

## 7. Hướng dẫn chủ quán: kết nối từng loại máy

Sau mỗi bước, vào **Cài đặt → Máy in**, chọn khổ giấy 58/80mm và bấm **In thử**.
Trang in thử có dòng tiếng Việt đầy đủ dấu và thước 32/48 cột để kiểm tra.

### A. Máy USB cắm máy tính (Xprinter, Epson, Antech…) — cách dễ nhất
1. Cài driver của hãng (đĩa kèm máy hoặc web hãng). In trang thử của Windows được là ổn.
2. Trong driver chọn khổ giấy 58 hoặc 80mm (Xprinter: "80mm × 3276mm" / "58mm × 3276mm").
3. Cài đặt app: **Hộp thoại in của trình duyệt**. Khi in, chọn đúng máy, **Lề: Không**, **Tỉ lệ: 100%**,
   tắt "Đầu trang và chân trang".
4. Muốn bấm là in ngay không hỏi: tạo shortcut Chrome thêm `--kiosk-printing`, đặt máy in nhiệt làm mặc định.

### B. Máy USB, in thẳng không hộp thoại (WebUSB)
1. Dùng Chrome/Edge, trang mở bằng HTTPS.
2. Cài đặt: **USB trực tiếp** → **Chọn máy in** → chọn máy trong danh sách → **In thử**.
3. Windows báo lỗi "Windows đang giữ máy in…": máy đang dùng driver của hãng. Chọn một trong ba:
   dùng cách A; dùng agent với máy in chia sẻ (cách D); hoặc dùng **Zadig** đổi driver của máy sang
   WinUSB (lúc đó cách A không dùng được nữa). macOS/Linux/Android thường chạy luôn.

### C. Máy in mạng LAN / Wi-Fi (cổng 9100)
1. In trang cấu hình của máy (giữ FEED khi bật) để xem IP, ví dụ `192.168.1.100`. Đặt IP tĩnh
   cùng dải với modem của quán (bằng tool của hãng hoặc trang web của máy).
2. Trên máy tính của quán cài **Node.js 18+**, rồi chạy:
   ```powershell
   node tools/print-agent/print-agent.mjs
   ```
   Nên đặt mã bảo vệ: `$env:PRINT_AGENT_TOKEN="matkhau"; node tools/print-agent/print-agent.mjs`.
   Cho tự chạy khi bật máy bằng Task Scheduler hoặc `pm2`.
3. Cài đặt app: **Máy in mạng LAN** → Địa chỉ agent `http://127.0.0.1:9123` → Máy in `192.168.1.100:9100`
   → **Kiểm tra agent** → **In thử**.
4. Cách khác, không cần agent: cài máy in IP vào Windows ("Add printer → TCP/IP"), dùng cách A.

### D. Máy USB đã cài driver, in thẳng qua agent (Windows)
1. Windows → Máy in → Thuộc tính máy in → **Chia sẻ**, đặt tên ngắn, ví dụ `XP80`.
2. Chạy agent như cách C. Ô Máy in nhập `\\localhost\XP80`.

### E. Máy in Bluetooth với điện thoại / máy tính bảng Android
- **Máy BLE** (máy mini đời mới): Chrome Android → **Bluetooth BLE** → **Chọn máy in** → chọn máy → **In thử**.
  Mở lại Chrome thì bấm **Chọn máy in** lần nữa.
- **Máy Bluetooth cổ điển** (không hiện trong danh sách BLE): cài app **RawBT**, ghép đôi máy trong app,
  rồi chọn kết nối **RawBT**.

### F. Máy in Bluetooth với laptop Windows
1. Ghép đôi máy in trong Cài đặt Bluetooth của Windows (mã PIN thường `0000` hoặc `1234`).
   Windows tạo một cổng COM ("Standard Serial over Bluetooth link").
2. Cài đặt app: **Cổng COM / Bluetooth cổ điển** → **Chọn máy in** → chọn cổng COM của máy → **In thử**.

### G. Máy POS Android có máy in sẵn (Sunmi V2/T2, iMin…)
1. Cài **RawBT** từ CH Play. Trong RawBT chọn máy in **InnerPrinter** (Sunmi) hoặc máy in nội bộ của hãng.
2. Mở trang chủ quán bằng Chrome trên máy POS → Cài đặt: **RawBT**, khổ **58mm** (V2) hoặc **80mm** (T2) → **In thử**.
3. Cách khác: chọn **Trình duyệt** nếu máy POS đã cài dịch vụ in (Mopria/dịch vụ in của hãng) —
   có hộp thoại in của Android.

### H. Máy Star (TSP100/TSP143…)
Cài driver Star và dùng **Hộp thoại in của trình duyệt** (cách A). Máy Star không hiểu lệnh ESC/POS
trừ khi bật chế độ giả lập trong tool Star (mC-Print3, TSP650II).

### Lỗi hay gặp
| Hiện tượng | Cách xử lý |
|---|---|
| In ra chữ lạ / dấu sai | Chọn **In dạng ảnh**, hoặc thử số bảng mã khác (27, 52, 30) |
| Chữ bị tràn / xuống dòng lệch | Chọn đúng khổ 58/80 giống giấy trong máy |
| Có chữ lạ chỗ mã QR | Tắt "In mã QR bằng lệnh của máy" |
| Hộp thoại in: phiếu nhỏ ở giữa / bị cắt lề | Trong hộp thoại: Lề = Không, Tỉ lệ = 100%, khổ giấy đúng của driver |
| Bluetooth in nửa chừng | Để máy gần hơn, sạc pin, thử lại |
| Agent: "Không gọi được agent" | Agent chưa chạy, sai địa chỉ, hoặc trình duyệt chặn (agent đã gửi header Private Network Access; dùng Chrome bản mới) |

## Nguồn tham khảo
- Epson ESC/POS — lệnh `ESC t` và bảng mã (WPC1258 = 52, TCVN-3 = 30/31): <https://download4.epson.biz/sec_pubs/pos/reference_en/escpos_dm/esc_lt.html>
- Bảng mã Windows-1258: <https://en.wikipedia.org/wiki/Windows-1258>
- Lỗi tiếng Việt trên Xprinter Q-200 (bảng mã 27): <https://github.com/DantSu/ESCPOS-ThermalPrinter-Android/issues/238>
- Tài liệu máy in gắn sẵn Sunmi (InnerPrinter, `sendRAWData`): <https://file.cdn.sunmi.com/SUNMIDOCS/SunmiPrinter-Developer-Docs-1-1.pdf>
