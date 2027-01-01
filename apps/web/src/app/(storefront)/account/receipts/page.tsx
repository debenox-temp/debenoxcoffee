import { Download, FileText } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/auth/session";
import { getMyReceipts } from "@/lib/storefront";
import { formatUGX, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReceiptsPage() {
  const session = await requireSession();
  const receipts = await getMyReceipts(session.sub);

  return (
    <AccountShell session={session} title="Receipts">
      {receipts.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No receipts yet. Receipts are generated once a payment is verified.
        </p>
      ) : (
        <div className="space-y-3">
          {receipts.map((r) => (
            <Card key={r.name}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-brand-700" />
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(r.payment_date)} · {r.payment_method ?? "—"}
                    </p>
                    <p className="text-sm text-muted-foreground">Ref: {r.pesapal_reference ?? "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{formatUGX(r.amount)}</span>
                  {r.pdf_file ? (
                    <Button asChild variant="outline" size="sm">
                      <a href={r.pdf_file} target="_blank" rel="noreferrer">
                        <Download className="mr-2 h-4 w-4" /> PDF
                      </a>
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">PDF not available</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
