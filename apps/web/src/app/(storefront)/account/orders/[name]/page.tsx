import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { requireCustomer } from "@/lib/auth/session";
import { getMyOrder } from "@/lib/storefront";
import { formatUGX, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({ params }: { params: Promise<{ name: string }> }) {
  const session = await requireCustomer();
  const { name } = await params;
  const order = await getMyOrder(session.sub, name);
  if (!order) notFound();

  const isDelivery = order.fulfilment_method === "Delivery";

  return (
    <AccountShell session={session} title={`Order ${order.name}`}>
      <Link href="/account/orders" className="mb-4 inline-flex items-center text-sm text-brand-700 hover:underline">
        <ArrowLeft className="mr-1 h-4 w-4" /> Back to orders
      </Link>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.items.map((item) => (
              <div key={item.item_code} className="flex justify-between text-sm">
                <span>
                  {item.item_name} <span className="text-muted-foreground">× {item.qty}</span>
                </span>
                <span className="font-medium">{formatUGX(item.amount)}</span>
              </div>
            ))}
            <Separator />
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatUGX(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">VAT ({order.vat_rate ?? 18}%)</span>
                <span>{formatUGX(order.vat_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Charges</span>
                <span>{order.charges ? formatUGX(order.charges) : "—"}</span>
              </div>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatUGX(order.grand_total)}</span>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Order date</p>
                <p className="font-medium">{formatDate(order.transaction_date)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p className="font-medium">{order.status ?? "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Payment</p>
                <Badge variant={order.payment_status === "Successful" ? "success" : "muted"}>
                  {order.payment_status ?? "Pending"}
                </Badge>
              </div>
              <div>
                <p className="text-muted-foreground">Payment method</p>
                <p className="font-medium">{order.payment_method ?? "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Fulfilment</p>
                <p className="font-medium">{order.fulfilment_method ?? "—"}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{isDelivery ? "Delivery details" : "Collection details"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Phone:</span> {order.contact_phone ?? "—"}</p>
              {isDelivery ? (
                <>
                  <p><span className="text-muted-foreground">Address:</span> {order.delivery_address_line ?? "—"}</p>
                  <p><span className="text-muted-foreground">District:</span> {order.district ?? "—"}</p>
                  <p><span className="text-muted-foreground">City/Town:</span> {order.city_town ?? "—"}</p>
                </>
              ) : (
                <p><span className="text-muted-foreground">Location:</span> {order.collection_location ?? "—"}</p>
              )}
            </CardContent>
          </Card>

          {order.payment?.pesapal_reference && (
            <Card>
              <CardHeader>
                <CardTitle>Payment reference</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><span className="text-muted-foreground">Pesapal reference:</span> {order.payment.pesapal_reference}</p>
                <p><span className="text-muted-foreground">Method:</span> {order.payment.payment_method ?? "—"}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AccountShell>
  );
}
