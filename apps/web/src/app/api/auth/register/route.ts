import { NextRequest, NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (isDemoMode()) {
    // Registration is simulated by the demo sign-in.
    return NextResponse.redirect(new URL("/account/login?demo=1", req.url));
  }
  return NextResponse.redirect(new URL("/account/login?error=not-configured", req.url));
}
