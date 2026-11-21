import { ImageResponse } from "next/og";

/** Biểu tượng app (PNG) cho manifest, thông báo push và màn hình chính iPhone. */
const SIZES = new Set([96, 180, 192, 512]);

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Number((await params).size);
  const size = SIZES.has(n) ? n : 192;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#04342c",
        }}
      >
        <div
          style={{
            width: "62%",
            height: "62%",
            borderRadius: "28%",
            background: "#d85a30",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: size * 0.34,
            fontWeight: 700,
          }}
        >
          Q
        </div>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
