import type { ReceiptLine, ReceiptWidth } from "@/lib/receipt";
import { formatVND } from "@/lib/utils";

export type ReceiptData = {
  restaurant: { name: string; address: string | null; phone: string | null };
  tableName: string;
  billCode: string;
  status: "OPEN" | "CHECKOUT_REQUESTED" | "PAID" | "CANCELLED";
  paymentMethod: "CASH" | "VIETQR" | null;
  /** Tiền mặt khách đưa — in kèm tiền thối để quán trả lại. */
  cashTendered: number | null;
  openedAt: string;
  printedAt: string;
  lines: ReceiptLine[];
  total: number;
  qr: { dataUrl: string; bankName: string; accountNo: string; accountName: string | null } | null;
};

/**
 * Hóa đơn in nhiệt khổ 80mm / 58mm. Chỉ dùng đen trắng, chữ đậm rõ, không nền —
 * để máy in nhiệt in sắc nét. Tiếng Việt in bằng font của máy tính nên không lỗi dấu.
 */
export function Receipt({ data, width }: { data: ReceiptData; width: ReceiptWidth }) {
  const paid = data.status === "PAID";
  const narrow = width === 58;
  const contentWidth = narrow ? 48 : 72; // vùng in thực tế (mm)

  return (
    <div className="receipt" style={{ width: `${contentWidth}mm` }}>
      <style>{`
        @page { size: ${width}mm auto; margin: 0; }
        html, body { background: #fff !important; margin: 0; padding: 0; }
        .receipt { margin: 0 auto; padding: 3mm 0 6mm; color: #000; font-family: var(--font-be-vietnam), Arial, sans-serif;
                   font-size: ${narrow ? 10.5 : 12}px; line-height: 1.35; }
        .receipt * { color: #000 !important; }
        .r-center { text-align: center; }
        .r-shop { font-size: ${narrow ? 15 : 18}px; font-weight: 800; text-transform: uppercase; line-height: 1.2; }
        .r-title { font-size: ${narrow ? 13 : 15}px; font-weight: 800; letter-spacing: .5px; margin: 2mm 0 1mm; }
        .r-hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
        .r-row { display: flex; justify-content: space-between; gap: 2mm; }
        .r-item { margin-bottom: 1.5mm; }
        .r-item-name { font-weight: 700; }
        .r-muted { font-size: .88em; }
        .r-total { font-size: ${narrow ? 15 : 18}px; font-weight: 800; align-items: baseline; }
        .r-total > span { white-space: nowrap; }
        .r-total > span:first-child { font-size: ${narrow ? 0.75 : 0.85}em; }
        .r-qr { width: ${narrow ? 34 : 42}mm; height: ${narrow ? 34 : 42}mm; display: block; margin: 1mm auto; image-rendering: pixelated; }
        @media screen { body { background: #e7e5e4 !important; } .receipt { background: #fff; margin: 16px auto; padding: 4mm; box-shadow: 0 2px 12px rgba(0,0,0,.15); } }
      `}</style>

      <div className="r-center">
        <div className="r-shop">{data.restaurant.name}</div>
        {data.restaurant.address && <div className="r-muted">{data.restaurant.address}</div>}
        {data.restaurant.phone && <div className="r-muted">ĐT: {data.restaurant.phone}</div>}
        <div className="r-title">{paid ? "HÓA ĐƠN THANH TOÁN" : "PHIẾU TẠM TÍNH"}</div>
      </div>

      <div className="r-row">
        <span>
          Bàn: <b>{data.tableName}</b>
        </span>
        <span>
          Số: <b>{data.billCode}</b>
        </span>
      </div>
      <div className="r-muted">Giờ vào: {data.openedAt}</div>
      <div className="r-muted">In lúc: {data.printedAt}</div>

      <hr className="r-hr" />

      {data.lines.length === 0 && <div className="r-center r-muted">(Chưa có món)</div>}
      {data.lines.map((l, i) => (
        <div key={i} className="r-item">
          <div className="r-item-name">{l.name}</div>
          {l.options.length > 0 && <div className="r-muted">{l.options.join(", ")}</div>}
          {l.note && <div className="r-muted">Ghi chú: {l.note}</div>}
          <div className="r-row">
            <span>
              {l.quantity} x {formatVND(l.unitPrice)}
            </span>
            <b>{formatVND(l.amount)}</b>
          </div>
        </div>
      ))}

      <hr className="r-hr" />

      <div className="r-row r-total">
        <span>TỔNG CỘNG</span>
        <span>{formatVND(data.total)}</span>
      </div>
      {paid && data.paymentMethod && (
        <div className="r-row">
          <span>Thanh toán</span>
          <span>{data.paymentMethod === "CASH" ? "Tiền mặt" : "Chuyển khoản"}</span>
        </div>
      )}
      {data.paymentMethod === "CASH" && data.cashTendered != null && (
        <>
          <div className="r-row">
            <span>Khách đưa</span>
            <span>{formatVND(data.cashTendered)}</span>
          </div>
          <div className="r-row">
            <b>Tiền thối</b>
            <b>{formatVND(Math.max(0, data.cashTendered - data.total))}</b>
          </div>
        </>
      )}

      {!paid && data.qr && (
        <>
          <hr className="r-hr" />
          <div className="r-center">
            <div>
              <b>Quét mã để chuyển khoản</b>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="r-qr" src={data.qr.dataUrl} alt="Mã VietQR" />
            <div className="r-muted">
              {data.qr.bankName} · {data.qr.accountNo}
              {data.qr.accountName ? ` · ${data.qr.accountName}` : ""}
            </div>
            <div className="r-muted">Nội dung: {data.billCode}</div>
          </div>
        </>
      )}

      <hr className="r-hr" />
      <div className="r-center">
        <b>Cảm ơn quý khách — hẹn gặp lại!</b>
      </div>
    </div>
  );
}
