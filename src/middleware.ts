import { NextResponse, type NextRequest } from "next/server";

/** Tells server components which page was asked for, so a signed-out visitor returns there after signing in. */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-path", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next/|api/|offline|sw.js|manifest|icon.svg|favicon).*)"] };
