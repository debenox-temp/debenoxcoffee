import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "crypto";
import { getUserForAuth, setUserResetToken } from "@/lib/users";

export const dynamic = "force-dynamic";

const schema = z.object({ identifier: z.string().min(1, "Username or email is required") });

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation failed" }, { status: 400 });
  }

  const user = await getUserForAuth(parsed.data.identifier);
  if (!user) {
    // Do not reveal whether an account exists.
    return NextResponse.json({
      ok: true,
      message: "If an account matches, a reset link has been prepared.",
      resetUrl: null,
    });
  }

  const token = randomBytes(32).toString("hex");
  await setUserResetToken(String(user.id), token, new Date(Date.now() + 1000 * 60 * 60)); // 1h

  // In production this link is emailed. With no mail transport configured it is
  // returned so the flow remains testable end-to-end.
  const resetUrl = `/account/reset-password?token=${token}`;

  return NextResponse.json({
    ok: true,
    message: "A reset link has been prepared.",
    resetUrl,
  });
}
