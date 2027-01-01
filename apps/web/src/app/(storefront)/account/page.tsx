import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireCustomer } from "@/lib/auth/session";
import { getMyOrders } from "@/lib/storefront";
import { formatUGX, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AccountOverviewPage() {
  const session = await requireCustomer();
  const orders = await getMyOrders(session.sub);
  const successful = orders.filter((o) => o.payment_status === "Successful");
  const totalSpent = successful.reduce((sum, o) => sum + (o.grand_total ?? 0), 0);

  return (
    <AccountShell session={session} title="Account overview">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total orders</p>
            <p className="mt-1 text-3xl font-bold">{orders.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total spent</p>
            <p className="mt-1 text-3xl font-bold">{formatUGX(totalSpent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Paid orders</p>
            <p className="mt-1 text-3xl font-bold">{successful.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent orders</h2>
          <Link href="/account/orders" className="flex items-center text-sm text-brand-700 hover:underline">
            View all <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
        <div className="mt-4 space-y-3">
          {orders.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              You have no orders yet.
            </p>
          ) : (
            orders.slice(0, 5).map((o) => (
              <Link key={o.name} href={`/account/orders/${o.name}`} className="block">
                <Card className="transition-colors hover:bg-muted/50">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="font-semibold">{o.name}</p>
                      <p className="text-sm text-muted-foreground">{formatDate(o.transaction_date)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatUGX(o.grand_total)}</p>
                      <p className="text-sm text-muted-foreground">{o.payment_status}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    </AccountShell>
  );
}
