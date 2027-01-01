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
import { RecordPaymentButton } from "@/components/admin/record-payment-button";
import { adminGetOrders } from "@/lib/storefront";
import { formatUGX, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const orders = await adminGetOrders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Orders</h1>
        <p className="text-sm text-muted-foreground">Sales orders created through the storefront</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Fulfilment</TableHead>
                <TableHead>Payment method</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.name}>
                  <TableCell className="font-medium">{o.name}</TableCell>
                  <TableCell>{formatDateTime(o.transaction_date)}</TableCell>
                  <TableCell>{o.fulfilment_method ?? "—"}</TableCell>
                  <TableCell>{o.payment_method ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={o.payment_status === "Successful" ? "success" : "muted"}>{o.payment_status ?? "Pending"}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatUGX(o.grand_total)}</TableCell>
                  <TableCell>
                    {o.payment_status !== "Successful" ? (
                      <RecordPaymentButton orderName={o.name} />
                    ) : (
                      <span className="block text-right text-xs text-muted-foreground">Paid</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {orders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="p-6 text-center text-sm text-muted-foreground">
                    No orders yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
