import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { adminDeleteProduct } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: Promise<{ itemCode: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { itemCode } = await params;
  await adminDeleteProduct(decodeURIComponent(itemCode));
  return NextResponse.json({ ok: true });
}
