import { NextRequest, NextResponse } from "next/server";
import { discoverOidc, buildLogoutUrl } from "@/lib/auth/oidc";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/", req.url));
  res.cookies.delete(SESSION_COOKIE);

  // Optionally terminate the Keycloak session too.
  if (env.keycloakIssuer) {
    try {
      const metadata = await discoverOidc(env.keycloakIssuer);
      return NextResponse.redirect(buildLogoutUrl(metadata, `${env.appUrl}/`));
    } catch {
      return res;
    }
  }
  return res;
}
