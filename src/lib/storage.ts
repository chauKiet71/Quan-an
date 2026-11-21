import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { secureToken } from "@/lib/codes";

/** Lưu ảnh vào thư mục ./uploads, phục vụ qua route /uploads/[file]. Đổi sang S3/R2 chỉ cần sửa file này. */
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveImage(file: File) {
  if (!file || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Chỉ nhận ảnh JPG, PNG hoặc WebP");
  if (file.size > MAX_BYTES) throw new Error("Ảnh tối đa 4MB");
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${secureToken(12)}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}

export async function readUpload(name: string) {
  if (!/^[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(name)) return null;
  try {
    const data = await readFile(path.join(UPLOAD_DIR, name));
    const ext = name.split(".").pop()!;
    const type = Object.entries(TYPES).find(([, e]) => e === ext)![0];
    return { data, type };
  } catch {
    return null;
  }
}
