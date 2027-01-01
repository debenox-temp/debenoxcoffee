import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify, SignJWT } from "jose";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "debenox_session";

export type UserRole = "admin" | "customer";

export interface Session {
  /** Stable user id (users.id). Equals customers.id for customer accounts. */
  sub: string;
  username: string;
  email: string;
  name: string;
  role: UserRole;
  /** Derived authorization roles: ["administrator"] or ["customer"]. */
  roles: string[];
}

const encoder = new TextEncoder();

function secretKey(): Uint8Array {
  return encoder.encode(env.sessionSecret);
}

export async function createSessionToken(session: Session, expiresIn = "8h"): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const role = payload.role === "admin" ? "admin" : "customer";
    return {
      sub: String(payload.sub ?? ""),
      username: String(payload.username ?? ""),
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role,
      roles: role === "admin" ? ["administrator"] : ["customer"],
    };
  } catch {
    return null;
  }
}

/** Server-side session read. Returns null when unauthenticated/expired. */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Require a session in a server component; redirects to login otherwise. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect("/account/login");
  }
  return session;
}

/** Require a specific role (e.g. "administrator"). */
export async function requireRole(role: string): Promise<Session> {
  const session = await requireSession();
  if (!session.roles.includes(role)) {
    redirect("/account");
  }
  return session;
}

/** Require an administrator session. */
export async function requireAdmin(): Promise<Session> {
  return requireRole("administrator");
}

/** Require a customer session; admins are sent to the admin console. */
export async function requireCustomer(): Promise<Session> {
  const session = await requireSession();
  if (session.role !== "customer") {
    redirect("/admin");
  }
  return session;
}

export function isAdmin(session: Session): boolean {
  return session.role === "admin";
}
