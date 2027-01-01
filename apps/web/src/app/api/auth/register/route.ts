import { NextRequest, NextResponse } from "next/server";
import { env, isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (isDemoMode() && !env.keycloakIssuer) {
    // Demo mode: registration is simulated by the demo sign-in.
    return NextResponse.redirect(new URL("/account/login?demo=1", req.url));
  }

  if (!env.keycloakIssuer) {
    return NextResponse.redirect(new URL("/account/login?error=not-configured", req.url));
  }

  const issuer = env.keycloakIssuer.replace(/\/+$/, "");
  const redirectUri = `${env.appUrl}/api/auth/callback`;
  const url = new URL(`${issuer}/protocol/openid-connect/registrations`);
  url.searchParams.set("client_id", env.keycloakClientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("redirect_uri", redirectUri);
  return NextResponse.redirect(url.toString());
}
