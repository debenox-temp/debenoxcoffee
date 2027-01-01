import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await getSession();
  if (!session) {
    redirect("/account/login?next=/checkout");
  }
  return <CheckoutForm sub={session.sub} email={session.email} />;
}
