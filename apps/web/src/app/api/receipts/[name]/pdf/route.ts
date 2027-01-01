import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getReceiptForPdf } from "@/lib/storefront";
import { buildReceiptPdf } from "@/lib/receipt-pdf";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name } = await params;
  const data = await getReceiptForPdf(name);
  if (!data) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  // Customers may only access their own receipts; admins can access any.
  const ownsReceipt = data.receipt.customer === session.sub;
  if (session.role !== "admin" && !ownsReceipt) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pdf = await buildReceiptPdf(data);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
    },
  });
}
