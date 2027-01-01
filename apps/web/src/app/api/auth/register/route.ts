import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Registration is simulated by the local sign-in flow.
  return NextResponse.redirect(new URL("/account/login?demo=1", req.url));
}
