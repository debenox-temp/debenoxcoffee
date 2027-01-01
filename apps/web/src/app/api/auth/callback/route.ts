import { NextRequest, NextResponse } from "next/server";
import { discoverOidc, exchangeCode, verifyIdToken } from "@/lib/auth/oidc";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const error = url.searchParams.get("error");
  if (error) {
    return NextResponse.redirect(new URL(`/account/login?error=${encodeURIComponent(error)}`, url.origin));
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = req.cookies.get("debenox_oauth_state")?.value;
  const verifier = req.cookies.get("debenox_oauth_pkce")?.value;
  const next = req.cookies.get("debenox_oauth_next")?.value ?? "/account";

  if (!code || !state || !verifier || state !== expectedState) {
    return NextResponse.redirect(new URL("/account/login?error=invalid_state", url.origin));
  }

  try {
    const metadata = await discoverOidc(env.keycloakIssuer);
    const tokens = await exchangeCode(metadata, {
      clientId: env.keycloakClientId,
      clientSecret: env.keycloakClientSecret || undefined,
      redirectUri: `${env.appUrl}/api/auth/callback`,
      code,
      codeVerifier: verifier,
    });
    const claims = await verifyIdToken(metadata, tokens.id_token, env.keycloakClientId);

    const sessionToken = await createSessionToken({
      sub: claims.sub,
      email: claims.email,
      name: claims.name,
      givenName: claims.givenName,
      familyName: claims.familyName,
      roles: claims.roles,
    });

    const res = NextResponse.redirect(new URL(next, url.origin));
    res.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    // Clear one-time OAuth cookies.
    res.cookies.delete("debenox_oauth_state");
    res.cookies.delete("debenox_oauth_pkce");
    res.cookies.delete("debenox_oauth_next");
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "callback_failed";
    return NextResponse.redirect(new URL(`/account/login?error=${encodeURIComponent(message)}`, url.origin));
  }
}
