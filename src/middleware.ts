import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import type { UserRole } from "@/constants";

/**
 * Edge authorisation gate.
 *
 * Runs before any route handler or page renders and enforces the role matrix in
 * one place. Route handlers still re-check with `requireRole`/`requireSuperAdmin`
 * (defence in depth) - this layer stops unauthorised traffic earlier and keeps
 * the redirect logic consistent between API and UI.
 */

const COOKIE_NAME = process.env.COOKIE_NAME ?? "fairhire_token";
const SECRET = new TextEncoder().encode(process.env.JWT_SECRET ?? "fairhire-development-secret-key-change-me");

interface Claims {
  sub: string;
  role: UserRole;
  mustChangePassword?: boolean;
  type: "access" | "refresh";
}

/** Public API endpoints that must stay reachable without a session. */
const PUBLIC_API = [
  "/api/health",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/auth/refresh",
  "/api/auth/refresh-token",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/super-admin/login",
  "/api/super-admin/logout",
  "/api/super-admin/forgot-password",
  "/api/super-admin/reset-password",
];

/** Path prefix -> roles allowed to reach it. */
const ROLE_MATRIX: { prefix: string; roles: UserRole[] }[] = [
  { prefix: "/api/admin", roles: ["SUPER_ADMIN"] },
  { prefix: "/api/super-admin", roles: ["SUPER_ADMIN"] },
  { prefix: "/api/hr", roles: ["HR", "SUPER_ADMIN"] },
  { prefix: "/admin", roles: ["SUPER_ADMIN"] },
  { prefix: "/hr", roles: ["HR", "SUPER_ADMIN"] },
  { prefix: "/candidate", roles: ["CANDIDATE"] },
  { prefix: "/notifications", roles: ["CANDIDATE", "HR", "ADMIN", "SUPER_ADMIN"] },
];

/**
 * Where each role is sent when it lands somewhere it may not be.
 * `ADMIN` is reserved and has no workspace yet, so it resolves to the
 * friendly no-access page rather than an area it cannot enter.
 */
const DASHBOARD_BY_ROLE: Record<UserRole, string> = {
  SUPER_ADMIN: "/admin",
  ADMIN: "/403",
  HR: "/hr",
  CANDIDATE: "/candidate",
};

function isApi(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

function forbidden(pathname: string, role: UserRole, request: NextRequest): NextResponse {
  if (isApi(pathname)) {
    return NextResponse.json(
      {
        status: "error",
        message: "You do not have permission to access this resource.",
        error: "FORBIDDEN",
        timestamp: new Date().toISOString(),
      },
      { status: 403 },
    );
  }
  const home = DASHBOARD_BY_ROLE[role];
  // Loop guard: never bounce a user back into the area that just denied them.
  // Without this a role whose home is itself protected would 307 forever.
  if (!home || pathname === home || pathname.startsWith(`${home}/`)) {
    return NextResponse.redirect(new URL("/403", request.url));
  }
  return NextResponse.redirect(new URL(home, request.url));
}

function unauthorized(pathname: string, request: NextRequest): NextResponse {
  if (isApi(pathname)) {
    return NextResponse.json(
      { status: "error", message: "Authentication required.", error: "UNAUTHORIZED", timestamp: new Date().toISOString() },
      { status: 401 },
    );
  }
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_API.includes(pathname)) return NextResponse.next();

  const rule = ROLE_MATRIX.find((entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`));
  const guardedChangePassword = pathname === "/change-password";
  if (!rule && !guardedChangePassword) return NextResponse.next();

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return unauthorized(pathname, request);

  let claims: Claims;
  try {
    const { payload } = await jwtVerify<Claims>(token, SECRET, { issuer: "fairhire", audience: "fairhire-app" });
    if (payload.type !== "access") return unauthorized(pathname, request);
    claims = payload;
  } catch {
    return unauthorized(pathname, request);
  }

  // A forced password rotation blocks every dashboard until it is completed.
  if (claims.mustChangePassword && !guardedChangePassword && !isApi(pathname)) {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }
  if (guardedChangePassword) return NextResponse.next();

  if (rule && !rule.roles.includes(claims.role)) return forbidden(pathname, claims.role, request);
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/hr/:path*", "/candidate/:path*", "/notifications", "/change-password", "/api/:path*"],
};
