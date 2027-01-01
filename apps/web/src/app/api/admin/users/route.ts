import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { createUser, listUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").regex(/^[a-zA-Z0-9._-]+$/, "Invalid username"),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(4, "Password must be at least 4 characters"),
  role: z.enum(["admin", "customer"]),
  name: z.string().optional(),
  mobile_no: z.string().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ users: await listUsers() });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation failed" }, { status: 400 });
  }

  try {
    const user = await createUser({
      username: parsed.data.username,
      email: parsed.data.email || undefined,
      password: parsed.data.password,
      role: parsed.data.role,
      name: parsed.data.name,
      mobile_no: parsed.data.mobile_no,
    });
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to create user" }, { status: 400 });
  }
}
