import { NextRequest, NextResponse } from "next/server";
import {
  buildAuthorizationUrl,
  discoverOidc,
  pkceChallenge,
  randomPkceVerifier,
  randomState,
} from "@/lib/auth/oidc";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { env, isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const next = req.nextUrl.searchParams.get("next") ?? "/account";
  const demo = req.nextUrl.searchParams.get("demo") === "1";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  // Demo login: mint a local demo session without Keycloak.
  // Only permitted when the app is running in demo mode.
  if (isDemoMode() && (demo || !env.keycloakIssuer)) {
    const token = await createSessionToken({
      sub: "demo-customer-001",
      email: "amina@example.com",
      name: "Amina Namuli",
      givenName: "Amina",
      familyName: "Namuli",
      roles: ["customer"],
    });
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

  if (!env.keycloakIssuer) {
    return NextResponse.redirect(new URL("/account/login?error=not-configured", req.url));
  }

  const metadata = await discoverOidc(env.keycloakIssuer);
  const state = randomState();
  const verifier = randomPkceVerifier();
  const redirectUri = `${env.appUrl}/api/auth/callback`;

  const authUrl = buildAuthorizationUrl(metadata, {
    clientId: env.keycloakClientId,
    redirectUri,
    codeChallenge: pkceChallenge(verifier),
    state,
  });

  const res = NextResponse.redirect(authUrl);
  res.cookies.set("debenox_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
  res.cookies.set("debenox_oauth_pkce", verifier, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
  res.cookies.set("debenox_oauth_next", safeNext, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
  return res;
}
