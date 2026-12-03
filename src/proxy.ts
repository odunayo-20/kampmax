import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_PATH, ADMIN_ROUTE } from "@/lib/admin/path";

/**
 * Hides the admin console behind a secret address (NEXT_PUBLIC_ADMIN_PATH).
 *  - /<secret>/...  is served by the real admin pages (the address in the browser does not change).
 *  - /admin/...     answers 404, as if the console did not exist.
 * With no secret configured (development) the console stays at /admin.
 */
export function proxy(request: NextRequest) {
  if (ADMIN_PATH === ADMIN_ROUTE) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const secret = `/${ADMIN_PATH}`;
  const real = `/${ADMIN_ROUTE}`;

  if (pathname === real || pathname.startsWith(`${real}/`)) {
    return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
  }
  if (pathname === secret || pathname.startsWith(`${secret}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = real + pathname.slice(secret.length);
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  // Skip static files, images and the API so the proxy only sees page requests.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
