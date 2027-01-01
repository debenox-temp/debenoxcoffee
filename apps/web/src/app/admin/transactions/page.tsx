import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminGetTransactions } from "@/lib/storefront";
import { formatUGX, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

function statusVariant(status: string) {
  switch (status) {
    case "Successful":
      return "success" as const;
    case "Failed":
      return "destructive" as const;
    case "Processing":
      return "warning" as const;
    default:
      return "muted" as const;
  }
}

export default async function AdminTransactionsPage() {
  const transactions = await adminGetTransactions();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Transactions</h1>
        <p className="text-sm text-muted-foreground">Verified Pesapal payment transactions</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t) => (
                <TableRow key={t.name}>
                  <TableCell className="font-mono text-xs">{t.pesapal_confirmation_code ?? t.name}</TableCell>
                  <TableCell>{t.sales_order ?? "—"}</TableCell>
                  <TableCell>{t.payment_method ?? "—"}</TableCell>
                  <TableCell><Badge variant={statusVariant(t.status)}>{t.status}</Badge></TableCell>
                  <TableCell>{formatDateTime(t.creation)}</TableCell>
                  <TableCell className="text-right font-medium">{formatUGX(t.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
