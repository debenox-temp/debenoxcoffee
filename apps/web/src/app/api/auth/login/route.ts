import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { isHttps } from "@/lib/redirect";
import { getUserForAuth } from "@/lib/users";
import { verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  identifier: z.string().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
  next: z.string().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  const { identifier, password, next } = parsed.data;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;

  const user = await getUserForAuth(identifier);
  if (!user || !verifyPassword(password, String(user.password_hash))) {
    return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
  }

  const role = user.role === "admin" ? "admin" : "customer";
  const name =
    role === "admin"
      ? "Debenox Admin"
      : String(user.customer_name ?? user.username ?? "Customer");
  const email = user.email ? String(user.email) : String(user.customer_email ?? "");

  const token = await createSessionToken({
    sub: String(user.id),
    username: String(user.username),
    email,
    name,
    role,
    roles: role === "admin" ? ["administrator"] : ["customer"],
  });

  // Role-aware landing page: admins go to the console, customers to their account.
  const redirect =
    role === "admin"
      ? safeNext?.startsWith("/admin")
        ? safeNext
        : "/admin"
      : safeNext && !safeNext.startsWith("/admin")
        ? safeNext
        : "/account";

  const res = NextResponse.json({ redirect });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(req),
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}
