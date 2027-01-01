import { PaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { adminGetPaymentSettings } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const settings = await adminGetPaymentSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Payment settings</h1>
        <p className="text-sm text-muted-foreground">Manage customer-facing payment destination information</p>
      </div>
      <PaymentSettingsForm settings={settings} />
    </div>
  );
}
