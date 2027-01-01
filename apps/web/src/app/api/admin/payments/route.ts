import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { adminUpdatePaymentSettings } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const schema = z.object({
  bank_name: z.string().optional(),
  bank_account_holder: z.string().optional(),
  bank_account_number: z.string().optional(),
  mobile_money_provider: z.string().optional(),
  mobile_money_account_name: z.string().optional(),
  mobile_money_phone: z.string().optional(),
  payment_destination_notes: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.roles.includes("administrator")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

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

  try {
    const result = await adminUpdatePaymentSettings(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
