import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const next = req.nextUrl.searchParams.get("next") ?? "/account";
  const demo = req.nextUrl.searchParams.get("demo");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  // Demo authentication: mint a local session (no external IdP).
  if (isDemoMode()) {
    const isAdmin = demo === "admin";
    const token = await createSessionToken(
      isAdmin
        ? {
            sub: "demo-admin-001",
            email: "admin@debenox.com",
            name: "Debenox Admin",
            roles: ["administrator"],
          }
        : {
            sub: "demo-customer-001",
            email: "amina@example.com",
            name: "Amina Namuli",
            givenName: "Amina",
            familyName: "Namuli",
            roles: ["customer"],
          },
    );
    const res = NextResponse.redirect(new URL(safeNext, req.url));
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return res;
  }

  return NextResponse.redirect(new URL("/account/login?error=not-configured", req.url));
}
