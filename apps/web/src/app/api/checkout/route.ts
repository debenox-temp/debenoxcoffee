import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { checkout } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  cart: z
    .array(z.object({ item_code: z.string().min(1), qty: z.number().int().positive() }))
    .min(1, "Cart is empty"),
  fulfilment_method: z.enum(["Delivery", "Collection"]),
  payment_method: z.enum(["Mobile Money", "Bank"]),
  contact_phone: z.string().min(3, "Phone number is required"),
  delivery_address_line: z.string().optional(),
  district: z.string().optional(),
  city_town: z.string().optional(),
  delivery_instructions: z.string().optional(),
  collection_location: z.string().optional(),
  collection_instructions: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "customer") {
    return NextResponse.json({ error: "Administrators cannot place orders" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  try {
    const result = await checkout(session.sub, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
