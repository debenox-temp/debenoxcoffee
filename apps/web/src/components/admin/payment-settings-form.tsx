"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentDestination } from "@/lib/types";

const schema = z.object({
  bank_name: z.string().optional(),
  bank_account_holder: z.string().optional(),
  bank_account_number: z.string().optional(),
  mobile_money_provider: z.string().optional(),
  mobile_money_account_name: z.string().optional(),
  mobile_money_phone: z.string().optional(),
  payment_destination_notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function PaymentSettingsForm({ settings }: { settings: PaymentDestination & { pesapal_mode?: string } }) {
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      bank_name: settings.bank_name ?? "",
      bank_account_holder: settings.bank_account_holder ?? "",
      bank_account_number: settings.bank_account_number ?? "",
      mobile_money_provider: settings.mobile_money_provider ?? "",
      mobile_money_account_name: settings.mobile_money_account_name ?? "",
      mobile_money_phone: settings.mobile_money_phone ?? "",
      payment_destination_notes: settings.payment_destination_notes ?? "",
    },
  });

  async function onSubmit(values: FormValues) {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save settings.");
        return;
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Pesapal gateway</CardTitle>
          <CardDescription>
            Current integration mode: <span className="font-medium">{settings.pesapal_mode ?? "Sandbox"}</span>.
            Settlement destination is managed directly with Pesapal.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Customer-facing payment details</CardTitle>
          <CardDescription>
            These details are shown to customers for manual / reference payments. They do not
            change Pesapal merchant settlement settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Bank details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="bank_name">Bank name</Label>
                  <Input id="bank_name" {...form.register("bank_name")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bank_account_holder">Account holder name</Label>
                  <Input id="bank_account_holder" {...form.register("bank_account_holder")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bank_account_number">Account number</Label>
                  <Input id="bank_account_number" {...form.register("bank_account_number")} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Mobile money details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="mobile_money_provider">Provider</Label>
                  <Input id="mobile_money_provider" placeholder="MTN / Airtel" {...form.register("mobile_money_provider")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mobile_money_account_name">Registered account name</Label>
                  <Input id="mobile_money_account_name" {...form.register("mobile_money_account_name")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mobile_money_phone">Phone number</Label>
                  <Input id="mobile_money_phone" {...form.register("mobile_money_phone")} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment_destination_notes">Notes for customers</Label>
              <Input id="payment_destination_notes" {...form.register("payment_destination_notes")} />
            </div>

            <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Saving these details records an audit log entry and requires administrator
                permissions. Actual Pesapal settlement changes follow Pesapal&apos;s merchant procedures.
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            {saved && (
              <p className="flex items-center gap-2 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" /> Settings saved
              </p>
            )}

            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save settings
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
