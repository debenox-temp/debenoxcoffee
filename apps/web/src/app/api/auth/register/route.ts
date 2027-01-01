import { NextRequest, NextResponse } from "next/server";
import { absoluteUrl } from "@/lib/redirect";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Registration is simulated by the local sign-in flow.
  return NextResponse.redirect(absoluteUrl(req, "/account/login?demo=1"));
}
