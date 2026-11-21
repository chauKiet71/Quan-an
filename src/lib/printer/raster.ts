"use client";

import QRCode from "qrcode";
import type { ReceiptWidth } from "@/lib/receipt";
import { PAPER, type PrintDoc, type TextSize } from "./document";
import { packMonochrome, type MonoBitmap } from "./escpos";

/**
 * Vẽ tài liệu thành ảnh đen trắng bằng canvas, dùng font của máy → tiếng Việt in đúng dấu
 * trên mọi máy ESC/POS (kể cả máy không có bảng mã tiếng Việt).
 */

const FONT = 'Arial, "Helvetica Neue", "Segoe UI", Roboto, sans-serif';
const PAD = 4;

function fontPx(width: ReceiptWidth, size: TextSize = "normal") {
  const base = width === 58 ? 21 : 24;
  return size === "big" ? Math.round(base * 1.7) : size === "tall" ? Math.round(base * 1.3) : base;
}

function wrapByWidth(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= max) {
        line = test;
        continue;
      }
      if (line) out.push(line);
      // Từ dài hơn cả dòng → cắt theo ký tự.
      let w = word;
      while (ctx.measureText(w).width > max && [...w].length > 1) {
        const chars = [...w];
        let n = chars.length - 1;
        while (n > 1 && ctx.measureText(chars.slice(0, n).join("")).width > max) n--;
        out.push(chars.slice(0, n).join(""));
        w = chars.slice(n).join("");
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

type Op = (ctx: CanvasRenderingContext2D, y: number) => void;

export function renderRaster(doc: PrintDoc, width: ReceiptWidth): MonoBitmap {
  const W = PAPER[width].dots;
  const inner = W - PAD * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  const measure = canvas.getContext("2d")!;
  const ops: { h: number; draw: Op }[] = [];
  const setFont = (ctx: CanvasRenderingContext2D, px: number, bold?: boolean) => {
    ctx.font = `${bold ? "bold " : ""}${px}px ${FONT}`;
  };

  for (const b of doc) {
    if (b.t === "text") {
      const px = fontPx(width, b.size);
      setFont(measure, px, b.bold);
      const lh = Math.round(px * 1.3);
      for (const line of wrapByWidth(measure, b.text, inner)) {
        ops.push({
          h: lh,
          draw: (ctx, y) => {
            setFont(ctx, px, b.bold);
            const align = b.align ?? "left";
            ctx.textAlign = align;
            ctx.fillText(line, align === "center" ? W / 2 : align === "right" ? W - PAD : PAD, y + px);
          },
        });
      }
    } else if (b.t === "row") {
      const px = fontPx(width, b.size);
      setFont(measure, px, b.bold);
      const lh = Math.round(px * 1.3);
      const rightW = measure.measureText(b.right).width;
      const leftLines = wrapByWidth(measure, b.left, inner);
      const last = leftLines[leftLines.length - 1] ?? "";
      const sameLine = measure.measureText(last).width + 12 + rightW <= inner;
      const lines = sameLine ? leftLines : [...leftLines, ""];
      lines.forEach((line, i) => {
        ops.push({
          h: lh,
          draw: (ctx, y) => {
            setFont(ctx, px, b.bold);
            ctx.textAlign = "left";
            ctx.fillText(line, PAD, y + px);
            if (i === lines.length - 1) {
              ctx.textAlign = "right";
              ctx.fillText(b.right, W - PAD, y + px);
            }
          },
        });
      });
    } else if (b.t === "hr") {
      ops.push({
        h: 16,
        draw: (ctx, y) => {
          for (let x = PAD; x < W - PAD; x += 10) ctx.fillRect(x, y + 7, 6, 2);
        },
      });
    } else if (b.t === "qr") {
      const qr = QRCode.create(b.data, { errorCorrectionLevel: "M" });
      const size = qr.modules.size;
      const scale = Math.max(2, Math.floor((W * 0.55) / size));
      const px = size * scale;
      ops.push({
        h: px + 16,
        draw: (ctx, y) => {
          const left = Math.floor((W - px) / 2);
          for (let my = 0; my < size; my++)
            for (let mx = 0; mx < size; mx++)
              if (qr.modules.data[my * size + mx]) ctx.fillRect(left + mx * scale, y + 8 + my * scale, scale, scale);
        },
      });
    } else if (b.t === "feed") {
      ops.push({ h: b.lines * fontPx(width), draw: () => {} });
    }
  }

  const H = Math.max(1, ops.reduce((s, o) => s + o.h, 0) + PAD * 2);
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "alphabetic";
  let y = PAD;
  for (const op of ops) {
    op.draw(ctx, y);
    y += op.h;
  }
  return packMonochrome(ctx.getImageData(0, 0, W, H).data, W, H, 150);
}
