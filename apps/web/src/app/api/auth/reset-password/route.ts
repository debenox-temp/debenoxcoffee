import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserByResetToken, updateUserPassword } from "@/lib/users";

export const dynamic = "force-dynamic";

const schema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string().min(4, "Password must be at least 4 characters"),
});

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

  const user = await getUserByResetToken(parsed.data.token);
  if (!user) {
    return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  }

  await updateUserPassword(String(user.id), parsed.data.password);
  return NextResponse.json({ ok: true });
}
