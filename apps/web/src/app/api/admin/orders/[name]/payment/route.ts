import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { adminRecordPayment } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name } = await params;
  try {
    const receipt = await adminRecordPayment(name);
    return NextResponse.json({ receipt });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to record payment" }, { status: 400 });
  }
}
