import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { updateCustomerProfile } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const profileSchema = z.object({
  customer_name: z.string().min(1),
  mobile_no: z.string().optional(),
  email: z.string().optional(),
  address_line1: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  country: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "customer") {
    return NextResponse.json({ error: "Administrators cannot edit a customer profile" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation failed" }, { status: 400 });
  }

  try {
    const profile = await updateCustomerProfile(session.sub, {
      customer_name: parsed.data.customer_name,
      mobile_no: parsed.data.mobile_no,
      email: parsed.data.email,
      address: {
        address_line1: parsed.data.address_line1,
        city: parsed.data.city,
        district: parsed.data.district,
        country: parsed.data.country,
      },
    });
    return NextResponse.json(profile);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
