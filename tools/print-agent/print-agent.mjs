#!/usr/bin/env node
/**
 * print-agent — chương trình in nhỏ chạy trên máy tính của quán (Node.js 18+, không cần cài thư viện).
 *
 * Trình duyệt (trang chủ quán) gửi lệnh ESC/POS tới agent qua http://127.0.0.1:9123, agent chuyển tiếp tới:
 *   - máy in mạng LAN/Wi-Fi:  192.168.1.100:9100   (cổng RAW 9100, mặc định nếu bỏ cổng)
 *   - máy in chia sẻ Windows: \\localhost\XP80     (máy in USB cài driver, bật Sharing)
 *   - thiết bị Linux:          /dev/usb/lp0, /dev/ttyUSB0, /dev/rfcomm0
 *
 * Chạy:   node tools/print-agent/print-agent.mjs
 * Biến môi trường (tùy chọn):
 *   PORT=9123  HOST=127.0.0.1         nơi agent lắng nghe (giữ 127.0.0.1 nếu trình duyệt chạy trên cùng máy)
 *   PRINT_AGENT_TOKEN=bimat           bắt buộc header X-Agent-Token khớp (nên đặt khi HOST=0.0.0.0)
 *   ALLOWED_ORIGINS=https://quan.vn   chỉ nhận lệnh từ các trang này (phân tách bằng dấu phẩy; mặc định: mọi trang)
 *   ALLOW_PUBLIC_TARGETS=1            cho phép gửi tới IP ngoài mạng nội bộ (mặc định chặn)
 */
import http from "node:http";
import net from "node:net";
import fs from "node:fs/promises";

const VERSION = "1.0.0";
const PORT = Number(process.env.PORT || 9123);
const HOST = process.env.HOST || "127.0.0.1";
const TOKEN = process.env.PRINT_AGENT_TOKEN || "";
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
const ALLOW_PUBLIC = process.env.ALLOW_PUBLIC_TARGETS === "1";
const MAX_BYTES = 4 * 1024 * 1024;

function isPrivateIPv4(ip) {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  return p[0] === 10 || p[0] === 127 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 169 && p[1] === 254);
}

/** Phân tích đích in; ném lỗi nếu không hợp lệ hoặc không được phép. */
function parseTarget(raw) {
  const t = (raw || "").trim();
  if (!t) throw new Error("Thiếu tham số target (máy in)");
  if (/^\\\\[^\\]+\\[^\\]+$/.test(t)) {
    if (process.platform !== "win32") throw new Error("Đường dẫn máy in chia sẻ \\\\máy\\tên chỉ dùng trên Windows");
    return { kind: "file", path: t };
  }
  if (/^\/dev\/(usb\/lp\d+|lp\d+|ttyUSB\d+|ttyACM\d+|ttyS\d+|rfcomm\d+)$/.test(t)) return { kind: "file", path: t };
  const m = t.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/);
  if (!m) throw new Error("target phải là IP:cổng (vd 192.168.1.100:9100), \\\\localhost\\TenMayIn hoặc /dev/usb/lp0");
  const host = m[1];
  const port = Number(m[2] || 9100);
  if (!ALLOW_PUBLIC && !isPrivateIPv4(host)) throw new Error("Chỉ gửi tới máy in trong mạng nội bộ (192.168.x.x, 10.x.x.x, 172.16–31.x.x)");
  if (port < 9100 || port > 9109) throw new Error("Cổng máy in RAW phải trong khoảng 9100–9109");
  return { kind: "tcp", host, port };
}

function sendTcp({ host, port }, data) {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host, port });
    let failed = false;
    sock.setTimeout(10_000, () => sock.destroy(new Error(`Hết thời gian chờ máy in ${host}:${port}`)));
    sock.on("connect", () => sock.end(data));
    sock.on("error", (e) => {
      failed = true;
      reject(new Error(`Không kết nối được máy in ${host}:${port} — ${e.message}`));
    });
    sock.on("close", () => {
      if (!failed) resolve();
    });
  });
}

async function print(target, data) {
  if (target.kind === "tcp") return sendTcp(target, data);
  try {
    await fs.writeFile(target.path, data);
  } catch (e) {
    throw new Error(`Không ghi được tới ${target.path} — ${e.message}`);
  }
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && (ORIGINS.length === 0 || ORIGINS.includes(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Agent-Token");
  // Chrome (Private Network Access): trang HTTPS gọi tới localhost/IP nội bộ cần header này.
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  return !origin || ORIGINS.length === 0 || ORIGINS.includes(origin);
}

function reply(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const allowed = cors(req, res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (!allowed) return reply(res, 403, { error: "Trang này không được phép dùng agent (ALLOWED_ORIGINS)" });
  if (TOKEN && req.headers["x-agent-token"] !== TOKEN) return reply(res, 401, { error: "Sai mã bảo vệ agent (X-Agent-Token)" });

  const url = new URL(req.url || "/", "http://agent");
  if (req.method === "GET" && url.pathname === "/health") return reply(res, 200, { ok: true, version: VERSION });

  if (req.method === "POST" && url.pathname === "/print") {
    let target;
    try {
      target = parseTarget(url.searchParams.get("target"));
    } catch (e) {
      return reply(res, 400, { error: e.message });
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BYTES) return reply(res, 413, { error: "Lệnh in quá lớn" });
      chunks.push(chunk);
    }
    try {
      await print(target, Buffer.concat(chunks));
      console.log(`[${new Date().toLocaleTimeString()}] in ${size} byte → ${url.searchParams.get("target")}`);
      return reply(res, 200, { ok: true, bytes: size });
    } catch (e) {
      console.error(`[${new Date().toLocaleTimeString()}] lỗi: ${e.message}`);
      return reply(res, 502, { error: e.message });
    }
  }

  reply(res, 404, { error: "Not found" });
});

server.listen(PORT, HOST, () => {
  console.log(`print-agent ${VERSION} đang chạy ở http://${HOST}:${PORT}`);
  if (HOST !== "127.0.0.1" && !TOKEN) console.warn("Cảnh báo: agent mở ra mạng LAN mà chưa đặt PRINT_AGENT_TOKEN.");
});
