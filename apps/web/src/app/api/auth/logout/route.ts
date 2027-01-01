import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { absoluteUrl } from "@/lib/redirect";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const res = NextResponse.redirect(absoluteUrl(req, "/"));
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
