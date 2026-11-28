// Ghép các cảnh PNG (do build-scenes.mjs tạo) thành video MP4 bằng ffmpeg:
// mỗi cảnh zoom chậm (Ken Burns), chuyển cảnh bằng xfade, kèm giọng đọc ElevenLabs (voice/*.mp3 nếu có).
// Thời lượng mỗi cảnh tự kéo dài cho vừa lời đọc.
// Chạy: node marketing/video/render-video.mjs            → bản ngang 16:9
//       node marketing/video/render-video.mjs vertical   → bản dọc 9:16 (TikTok/Reels)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const VERTICAL = process.argv[2] === "vertical";
const [W, H] = VERTICAL ? [1080, 1920] : [1920, 1080];
const sceneDir = join(here, VERTICAL ? "scenes-vertical" : "scenes");
const FPS = 30;
const FADE = 0.6;
const VOICE_LEAD = 0.35; // giọng bắt đầu sau khi cảnh hiện ra một chút
const VOICE_TAIL = 0.7;  // khoảng nghỉ sau lời đọc trước khi chuyển cảnh

// [tên cảnh, thời lượng tối thiểu (giây), kiểu chuyển cảnh vào cảnh này]
const scenes = [
  ["01-intro", 4.5],
  ["02-van-de", 5.5, "slideleft"],
  ["03-giai-phap", 4.5, "fade"],
  ["04-khach-menu", 6, "slideleft"],
  ["05-khach-chon-mon", 5.5, "slideleft"],
  ["06-khach-hoa-don", 6, "slideleft"],
  ["07-quan-bep", 6, "fade"],
  ["08-quan-so-do-ban", 5.5, "slideleft"],
  ["09-quan-qr", 5, "slideleft"],
  ["10-quan-menu", 5.5, "slideleft"],
  ["11-loi-ich", 6.5, "fade"],
  ["12-bat-dau", 6.5, "fade"],
].map(([name, min, tr]) => {
  const voice = join(here, "voice", `${name}.mp3`);
  const hasVoice = existsSync(voice);
  const vlen = hasVoice
    ? Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", voice]).toString())
    : 0;
  // Cảnh phải đủ dài để nói hết câu trước khi bắt đầu chuyển sang cảnh sau
  const dur = Math.max(min, VOICE_LEAD + vlen + VOICE_TAIL + FADE);
  return { name, dur: Math.round(dur * 10) / 10, tr, voice: hasVoice ? voice : null };
});

const args = ["-y"];
for (const s of scenes) args.push("-loop", "1", "-framerate", String(FPS), "-t", String(s.dur), "-i", join(sceneDir, `${s.name}.png`));
const voiced = scenes.filter((s) => s.voice);
for (const s of voiced) args.push("-i", s.voice);

const parts = [];
scenes.forEach((s, i) => {
  const frames = Math.round(s.dur * FPS);
  // Phóng nền lên gấp đôi rồi zoompan để chuyển động zoom không bị giật
  parts.push(
    `[${i}:v]scale=${W * 2}:${H * 2},zoompan=z='1+0.05*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p[v${i}]`,
  );
});

// Ghép hình + tính thời điểm bắt đầu của từng cảnh
let prev = "v0";
let elapsed = scenes[0].dur;
scenes[0].start = 0;
for (let i = 1; i < scenes.length; i++) {
  scenes[i].start = elapsed - FADE;
  const out = i === scenes.length - 1 ? "vx" : `x${i}`;
  parts.push(`[${prev}][v${i}]xfade=transition=${scenes[i].tr}:duration=${FADE}:offset=${scenes[i].start.toFixed(3)}[${out}]`);
  prev = out;
  elapsed += scenes[i].dur - FADE;
}
parts.push(`[vx]fade=t=in:st=0:d=0.5,fade=t=out:st=${(elapsed - 0.8).toFixed(3)}:d=0.8[vout]`);

// Giọng đọc: đặt từng đoạn đúng thời điểm cảnh của nó
const maps = ["-map", "[vout]"];
if (voiced.length) {
  voiced.forEach((s, k) => {
    const ms = Math.round((s.start + VOICE_LEAD) * 1000);
    parts.push(`[${scenes.length + k}:a]aresample=48000,adelay=${ms}|${ms}[a${k}]`);
  });
  parts.push(`${voiced.map((_, k) => `[a${k}]`).join("")}amix=inputs=${voiced.length}:normalize=0,apad,atrim=0:${elapsed.toFixed(3)}[aout]`);
  maps.push("-map", "[aout]", "-c:a", "aac", "-b:a", "192k");
}

const output = join(here, VERTICAL ? "QuetLaOrder-gioi-thieu-doc.mp4" : "QuetLaOrder-gioi-thieu.mp4");
args.push(
  "-filter_complex", parts.join(";"), ...maps,
  "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
  output,
);
console.log(scenes.map((s) => `${s.name} ${s.dur}s`).join("\n"));
console.log(`Tổng thời lượng ≈ ${elapsed.toFixed(1)}s, giọng đọc: ${voiced.length}/${scenes.length} cảnh`);
execFileSync("ffmpeg", args, { stdio: ["ignore", "ignore", "inherit"] });
console.log("Đã xuất:", output);
