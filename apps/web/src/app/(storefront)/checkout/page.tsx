import { CheckoutForm } from "@/components/storefront/checkout-form";
import { requireCustomer } from "@/lib/auth/session";
import { getCheckoutConfig } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await requireCustomer();
  const config = await getCheckoutConfig();
  return (
    <CheckoutForm
      email={session.email}
      vatRate={config.vat_rate}
      deliveryFee={config.delivery_fee}
    />
  );
}
