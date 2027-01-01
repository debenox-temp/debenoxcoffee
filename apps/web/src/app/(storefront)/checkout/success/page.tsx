import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function CheckoutSuccessPage() {
  return (
    <div className="container flex flex-col items-center justify-center py-24 text-center">
      <CheckCircle2 className="h-16 w-16 text-emerald-600" />
      <h1 className="mt-4 text-3xl font-bold">Order placed</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        Thank you for your order. Your payment is being processed and confirmed with Pesapal.
        You will receive a confirmation email once it is verified.
      </p>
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
