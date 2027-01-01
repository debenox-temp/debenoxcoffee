import Link from "next/link";
import { AlertTriangle, Boxes, ShoppingCart, Users, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAnalytics } from "@/lib/storefront";
import { formatUGX, formatDateTime } from "@/lib/format";
import type { OrderSummary, Transaction } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Analytics {
  revenue: number;
  total_customers: number;
  total_products: number;
  total_orders: number;
  payments: { successful: number; pending: number; failed: number };
  low_stock: { item_code: string; item_name: string; actual_qty: number; reorder_level: number }[];
  recent_orders: OrderSummary[];
  recent_transactions: Transaction[];
}

export default async function AdminDashboardPage() {
  const a = (await getAnalytics()) as Analytics;

  const stats = [
    { label: "Total revenue", value: formatUGX(a.revenue), icon: Wallet },
    { label: "Customers", value: String(a.total_customers), icon: Users },
    { label: "Products", value: String(a.total_products), icon: Boxes },
    { label: "Orders", value: String(a.total_orders), icon: ShoppingCart },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Business performance at a glance</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-700 text-white">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Successful payments</p>
            <p className="text-2xl font-bold text-emerald-600">{a.payments.successful}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Pending payments</p>
            <p className="text-2xl font-bold text-amber-500">{a.payments.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Failed payments</p>
            <p className="text-2xl font-bold text-destructive">{a.payments.failed}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent orders</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.recent_orders.map((o) => (
                  <TableRow key={o.name}>
                    <TableCell>
                      <Link href={`/admin/orders`} className="font-medium hover:underline">{o.name}</Link>
                    </TableCell>
                    <TableCell><Badge variant={o.payment_status === "Successful" ? "success" : "muted"}>{o.payment_status}</Badge></TableCell>
                    <TableCell className="text-right font-medium">{formatUGX(o.grand_total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent transactions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.recent_transactions.map((t) => (
                  <TableRow key={t.name}>
                    <TableCell className="font-mono text-xs">{t.pesapal_confirmation_code ?? t.name}</TableCell>
                    <TableCell><Badge variant={t.status === "Successful" ? "success" : "muted"}>{t.status}</Badge></TableCell>
                    <TableCell className="text-right font-medium">{formatUGX(t.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {a.low_stock.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" /> Low-stock products
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {a.low_stock.map((item) => (
                <div key={item.item_code} className="flex items-center justify-between rounded-md bg-muted/50 px-4 py-2 text-sm">
                  <span className="font-medium">{item.item_name}</span>
                  <span className="text-muted-foreground">
                    {item.actual_qty} left (reorder at {item.reorder_level})
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
