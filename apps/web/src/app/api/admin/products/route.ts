import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import {
  adminCreateProduct,
  adminGetProduct,
  adminGetProducts,
  adminUpdateProduct,
} from "@/lib/storefront";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ products: await adminGetProducts() });
}

const productSchema = z.object({
  item_code: z.string().min(1, "Item code is required"),
  name: z.string().min(1, "Name is required"),
  item_group: z.string().min(1, "Category is required"),
  description: z.string().optional(),
  price_rate: z.coerce.number().min(0, "Price must be zero or more"),
  stock_qty: z.coerce.number().min(0).optional(),
  reorder_level: z.coerce.number().min(0).optional(),
  warehouse: z.string().optional(),
  stock_uom: z.string().optional(),
  is_active: z.boolean().optional(),
  is_stock_item: z.boolean().optional(),
});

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

  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation failed" }, { status: 400 });
  }

  try {
    const input = parsed.data;
    const exists = Boolean(await adminGetProduct(input.item_code));
    const product = exists ? await adminUpdateProduct(input.item_code, input) : await adminCreateProduct(input);
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to save product" }, { status: 400 });
  }
}
