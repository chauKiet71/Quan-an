// Tạo giọng đọc cho từng cảnh bằng ElevenLabs → marketing/video/voice/<cảnh>.mp3
// API key KHÔNG nằm trong repo: đọc từ file chỉ định bởi ELEVENLABS_KEY_FILE (hoặc biến ELEVENLABS_API_KEY).
// Chạy: node marketing/video/voiceover.mjs        (bỏ qua cảnh đã có file; thêm --force để tạo lại)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { narration } from "./narration.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "voice");
mkdirSync(outDir, { recursive: true });

const keyFile = process.env.ELEVENLABS_KEY_FILE || "C:/Users/DELL/Documents/api_key_elevanlabs.txt";
const apiKey = (process.env.ELEVENLABS_API_KEY || readFileSync(keyFile, "utf8")).trim();
const voiceId = process.env.ELEVENLABS_VOICE_ID || "5CVDNcIPiOYgRUQuxXd7";
const model = process.env.ELEVENLABS_MODEL || "eleven_v3";
const force = process.argv.includes("--force");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

for (const [scene, text] of Object.entries(narration)) {
  if (only && scene !== only) continue;
  const out = join(outDir, `${scene}.mp3`);
  if (existsSync(out) && !force) { console.log("skip", scene); continue; }
  const body = { text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.8 } };
  if (model !== "eleven_v3") body.language_code = "vi";
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error(`Lỗi ${scene}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log("ok", scene);
}
