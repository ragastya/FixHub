import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES, verifySessionToken } from "@/lib/session-token";

const PUBLIC_CUSTOMER_PATHS = new Set(["/login", "/register"]);
const PUBLIC_PARTNER_PATHS = new Set(["/partner/login", "/partner/register"]);
const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/register"]);

function hasValidSession(request: NextRequest) {
  const customerId = verifySessionToken(request.cookies.get(COOKIE_NAMES.CUSTOMER)?.value);
  const partnerId = verifySessionToken(request.cookies.get(COOKIE_NAMES.PARTNER)?.value);
  const adminId = verifySessionToken(request.cookies.get(COOKIE_NAMES.ADMIN)?.value);

  return {
    customerId,
    partnerId,
    adminId,
    hasAny: Boolean(customerId || partnerId || adminId),
  };
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Allow Next.js internals, static assets, PWA files, and auth APIs
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|map)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const sessions = hasValidSession(request);
  const appPortal = process.env.FIXHUB_PORTAL; // CUSTOMER | PARTNER | ADMIN | undefined

  // Protect all non-auth API routes
  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/admin/") && !sessions.adminId) {
      return NextResponse.json(
        { error: "Akses ditolak. Anda harus login sebagai Admin." },
        { status: 401 }
      );
    }

    if (!sessions.hasAny) {
      return NextResponse.json(
        { error: "Anda harus memiliki akun dan login terlebih dahulu untuk menggunakan fitur ini." },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  // Dedicated PARTNER server (e.g., localhost:3001)
  if (appPortal === "PARTNER") {
    if (PUBLIC_PARTNER_PATHS.has(pathname)) {
      if (sessions.partnerId) {
        return NextResponse.redirect(new URL("/partner", request.url));
      }
      return NextResponse.next();
    }
    if (!sessions.partnerId) {
      const loginUrl = new URL("/partner/login", request.url);
      loginUrl.searchParams.set("required", "1");
      if (pathname !== "/" && (pathname.startsWith("/partner") || pathname.startsWith("/spareparts"))) {
        loginUrl.searchParams.set("next", `${pathname}${search}`);
      }
      return NextResponse.redirect(loginUrl);
    }
    if (!pathname.startsWith("/partner") && !pathname.startsWith("/spareparts")) {
      return NextResponse.redirect(new URL("/partner", request.url));
    }
    return NextResponse.next();
  }

  // Dedicated ADMIN server (e.g., localhost:3002)
  if (appPortal === "ADMIN") {
    if (PUBLIC_ADMIN_PATHS.has(pathname)) {
      if (sessions.adminId) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
      return NextResponse.next();
    }
    if (!sessions.adminId) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("required", "1");
      if (pathname !== "/" && pathname.startsWith("/admin")) {
        loginUrl.searchParams.set("next", `${pathname}${search}`);
      }
      return NextResponse.redirect(loginUrl);
    }
    if (!pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // Dedicated CUSTOMER server (e.g., localhost:3000)
  if (appPortal === "CUSTOMER") {
    if (PUBLIC_CUSTOMER_PATHS.has(pathname)) {
      if (sessions.customerId) {
        return NextResponse.redirect(new URL("/", request.url));
      }
      return NextResponse.next();
    }
    if (!sessions.customerId) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("required", "1");
      if (
        pathname !== "/" &&
        !pathname.startsWith("/partner") &&
        !pathname.startsWith("/spareparts") &&
        !pathname.startsWith("/admin")
      ) {
        loginUrl.searchParams.set("next", `${pathname}${search}`);
      }
      return NextResponse.redirect(loginUrl);
    }
    if (
      pathname.startsWith("/partner") ||
      pathname.startsWith("/spareparts") ||
      pathname.startsWith("/admin")
    ) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  // Fallback unified mode (when FIXHUB_PORTAL is not set)
  if (PUBLIC_CUSTOMER_PATHS.has(pathname)) {
    if (sessions.customerId) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }
  if (PUBLIC_PARTNER_PATHS.has(pathname)) {
    if (sessions.partnerId) {
      return NextResponse.redirect(new URL("/partner", request.url));
    }
    return NextResponse.next();
  }
  if (PUBLIC_ADMIN_PATHS.has(pathname)) {
    if (sessions.adminId) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    if (!sessions.adminId) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("required", "1");
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/partner") || pathname.startsWith("/spareparts")) {
    if (!sessions.partnerId) {
      const loginUrl = new URL("/partner/login", request.url);
      loginUrl.searchParams.set("required", "1");
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (!sessions.hasAny) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("required", "1");
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
