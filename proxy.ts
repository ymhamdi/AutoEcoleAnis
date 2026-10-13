import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth-constants";
import { espaceForPath, loginHref } from "@/lib/espaces";
import { pathInArea } from "@/lib/roles";

// Optimistic check only: no session cookie → send to the matching login page.
// The real verification (DB lookup + role) happens in lib/server/session.ts,
// called by every page and server action.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathInArea(pathname, "/login") || request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  const next = pathname === "/" ? undefined : pathname + search;
  return NextResponse.redirect(new URL(loginHref(espaceForPath(pathname), next), request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
