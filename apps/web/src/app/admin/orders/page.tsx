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
                <TableHead>Fulfilment status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.name}>
                  <TableCell className="font-medium">{o.name}</TableCell>
                  <TableCell>{formatDateTime(o.transaction_date)}</TableCell>
                  <TableCell>{o.fulfilment_method ?? "—"}</TableCell>
                  <TableCell>{o.fulfilment_status ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={o.payment_status === "Successful" ? "success" : "muted"}>{o.payment_status ?? "Pending"}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatUGX(o.grand_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
