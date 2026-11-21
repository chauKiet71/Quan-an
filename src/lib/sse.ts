import "server-only";
import { subscribe } from "@/lib/realtime";

/** Tạo response Server-Sent Events cho 1 topic; tự dọn khi client ngắt kết nối. */
export function sseResponse(request: Request, topic: string) {
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      let unsubscribe = () => {};
      try {
        unsubscribe = await subscribe(topic, (event) => write(`data: ${JSON.stringify(event)}\n\n`));
      } catch (err) {
        // Không LISTEN được → đóng stream để trình duyệt thấy mất kết nối, tự nối lại
        // sau 5s và trong lúc đó chuyển sang polling. Không báo "Live" giả.
        console.error("[sse] subscribe failed", err);
        write(`retry: 5000\n\n`);
        closed = true;
        try {
          controller.close();
        } catch {
          /* đã đóng */
        }
        return;
      }
      // Chỉ báo "hello" (→ chấm Live xanh) sau khi đã LISTEN thành công.
      write(`retry: 3000\ndata: ${JSON.stringify({ type: "hello" })}\n\n`);
      const ping = setInterval(() => write(`: ping\n\n`), 25_000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* đã đóng */
        }
      };
      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
