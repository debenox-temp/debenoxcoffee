import Link from "next/link";
import { AccountShell } from "@/components/account/account-shell";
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
import { requireCustomer } from "@/lib/auth/session";
import { getMyOrders } from "@/lib/storefront";
import { formatUGX, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await requireCustomer();
  const orders = await getMyOrders(session.sub);

  return (
    <AccountShell session={session} title="My orders">
      {orders.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          You have no orders yet.
        </p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Fulfilment</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.name}>
                    <TableCell>
                      <Link href={`/account/orders/${o.name}`} className="font-medium hover:underline">
                        {o.name}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDate(o.transaction_date)}</TableCell>
                    <TableCell>{o.fulfilment_method ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={o.payment_status === "Successful" ? "success" : "muted"}>
                        {o.payment_status ?? "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">{formatUGX(o.grand_total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </AccountShell>
  );
}
