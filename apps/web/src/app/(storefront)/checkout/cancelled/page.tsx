import Link from "next/link";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CheckoutCancelledPage() {
  return (
    <div className="container flex flex-col items-center justify-center py-24 text-center">
      <XCircle className="h-16 w-16 text-destructive" />
      <h1 className="mt-4 text-3xl font-bold">Payment cancelled</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        Your payment was cancelled. Your cart has been kept so you can try again whenever you are ready.
      </p>
      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/cart">Return to cart</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/products">Continue shopping</Link>
        </Button>
      </div>
    </div>
  );
}
