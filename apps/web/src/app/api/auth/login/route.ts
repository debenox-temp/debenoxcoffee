import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const next = req.nextUrl.searchParams.get("next") ?? "/account";
  const demo = req.nextUrl.searchParams.get("demo");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  // Simulated local sign-in (no external identity provider). The session
  // subject maps to a customer record in PostgreSQL via `customers.id`.
  const isAdmin = demo === "admin";
  const token = await createSessionToken(
    isAdmin
      ? {
          sub: "demo-admin-001",
          email: "admin@debenoxcoffee.com",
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
