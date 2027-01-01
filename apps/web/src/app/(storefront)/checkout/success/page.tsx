import Link from "next/link";
import { CheckCircle2, Banknote, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireCustomer } from "@/lib/auth/session";
import { getMyOrder, getPaymentDestination } from "@/lib/storefront";
import { formatUGX } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string }>;
}) {
  const session = await requireCustomer();
  const { reference } = await searchParams;

  const order = reference ? await getMyOrder(session.sub, reference) : null;
  const destination = await getPaymentDestination();
  const method = order?.payment_method ?? "Mobile Money";

  return (
    <div className="container flex flex-col items-center justify-center py-16 text-center">
      <CheckCircle2 className="h-16 w-16 text-emerald-600" />
      <h1 className="mt-4 text-3xl font-bold">Order placed</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        Thank you for your order{reference ? ` (${reference})` : ""}. Your order is awaiting payment.
        Complete payment using the details below and it will be recorded against your order.
      </p>

      {order && (
        <Card className="mt-6 w-full max-w-md">
          <CardContent className="space-y-4 p-6 text-left">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Amount due</span>
              <span className="text-lg font-bold">{formatUGX(order.grand_total)}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm">
              {method === "Bank" ? <Banknote className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
              <span className="font-medium">Pay via {method}</span>
            </div>

            {method === "Bank" ? (
              <div className="space-y-1 text-sm">
                <p><span className="text-muted-foreground">Bank:</span> {destination.bank_name ?? "—"}</p>
                <p><span className="text-muted-foreground">Account holder:</span> {destination.bank_account_holder ?? "—"}</p>
                <p><span className="text-muted-foreground">Account number:</span> {destination.bank_account_number ?? "—"}</p>
              </div>
            ) : (
              <div className="space-y-1 text-sm">
                <p><span className="text-muted-foreground">Provider:</span> {destination.mobile_money_provider ?? "—"}</p>
                <p><span className="text-muted-foreground">Account name:</span> {destination.mobile_money_account_name ?? "—"}</p>
                <p><span className="text-muted-foreground">Phone:</span> {destination.mobile_money_phone ?? "—"}</p>
              </div>
            )}

            {destination.payment_destination_notes && (
              <p className="text-xs text-muted-foreground">{destination.payment_destination_notes}</p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/account/orders">View my orders</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/products">Continue shopping</Link>
        </Button>
      </div>
    </div>
  );
}
