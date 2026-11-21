import { NextResponse, type NextRequest } from "next/server";

/**
 * Kiểm tra lạc quan: chưa có cookie phiên thì chuyển về /login ngay.
 * Việc kiểm tra quyền thật sự (role, quán của ai) nằm ở từng page/server action.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("qa_session");
  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/owner/:path*", "/admin/:path*", "/me/:path*", "/print/:path*"],
};
