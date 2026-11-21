import QRCode from "qrcode";
import type { ReceiptWidth } from "@/lib/receipt";
import type { PrintDoc } from "@/lib/printer/document";

/**
 * Vẽ một tài liệu in (phiếu bếp, trang in thử) thành HTML khổ 58/80mm để in qua hộp thoại
 * của trình duyệt — dùng font của máy tính nên tiếng Việt luôn đúng dấu.
 */
export async function DocPaper({ doc, width }: { doc: PrintDoc; width: ReceiptWidth }) {
  const narrow = width === 58;
  const qrs = await Promise.all(
    doc.map((b) => (b.t === "qr" ? QRCode.toDataURL(b.data, { margin: 1, width: 300, errorCorrectionLevel: "M" }) : null)),
  );

  return (
    <div className="receipt" style={{ width: `${narrow ? 48 : 72}mm` }}>
      <style>{`
        @page { size: ${width}mm auto; margin: 0; }
        html, body { background: #fff !important; margin: 0; padding: 0; }
        .receipt { margin: 0 auto; padding: 3mm 0 6mm; color: #000; font-family: var(--font-be-vietnam), Arial, sans-serif;
                   font-size: ${narrow ? 11 : 12.5}px; line-height: 1.35; }
        .receipt * { color: #000 !important; }
        .d-row { display: flex; justify-content: space-between; gap: 2mm; }
        .d-row > span:last-child { white-space: nowrap; }
        .d-tall { font-size: 1.35em; }
        .d-big { font-size: 1.8em; line-height: 1.15; }
        .d-hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
        .d-qr { width: ${narrow ? 30 : 38}mm; height: ${narrow ? 30 : 38}mm; display: block; margin: 1mm auto; image-rendering: pixelated; }
        @media screen { body { background: #e7e5e4 !important; } .receipt { background: #fff; margin: 16px auto; padding: 4mm; box-shadow: 0 2px 12px rgba(0,0,0,.15); } }
      `}</style>
      {doc.map((b, i) => {
        switch (b.t) {
          case "text":
            return (
              <div
                key={i}
                className={b.size === "big" ? "d-big" : b.size === "tall" ? "d-tall" : undefined}
                style={{ textAlign: b.align ?? "left", fontWeight: b.bold ? 800 : 400, whiteSpace: "pre-wrap" }}
              >
                {b.text}
              </div>
            );
          case "row":
            return (
              <div key={i} className={`d-row${b.size === "tall" ? " d-tall" : ""}`} style={{ fontWeight: b.bold ? 800 : 400 }}>
                <span>{b.left}</span>
                <span>{b.right}</span>
              </div>
            );
          case "hr":
            return <hr key={i} className="d-hr" />;
          case "qr":
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={i} className="d-qr" src={qrs[i]!} alt="Mã QR" />;
          case "feed":
            return <div key={i} style={{ height: `${b.lines * 1.35}em` }} />;
        }
      })}
    </div>
  );
}
