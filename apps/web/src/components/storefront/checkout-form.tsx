"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useCart } from "@/components/storefront/cart-provider";
import { formatUGX } from "@/lib/format";
import { Banknote, Smartphone } from "lucide-react";
import type { PaymentMethod } from "@/lib/types";

const schema = z.object({
  fulfilment_method: z.enum(["Delivery", "Collection"]),
  payment_method: z.enum(["Mobile Money", "Bank"]),
  contact_phone: z.string().min(3, "Phone number is required"),
  delivery_address_line: z.string().optional(),
  district: z.string().optional(),
  city_town: z.string().optional(),
  delivery_instructions: z.string().optional(),
  collection_location: z.string().optional(),
  collection_instructions: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function CheckoutForm({
  email,
  vatRate,
  deliveryFee,
}: {
  email: string;
  vatRate: number;
  deliveryFee: number;
}) {
  const { items, total } = useCart();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [method, setMethod] = React.useState<"Delivery" | "Collection">("Delivery");
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>("Mobile Money");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fulfilment_method: "Delivery", payment_method: "Mobile Money", contact_phone: "" },
  });

  // Preview only — the authoritative total is recalculated server-side.
  const subtotal = total;
  const vatAmount = Math.round(subtotal * vatRate) / 100;
  const charges = method === "Delivery" ? deliveryFee : 0;
  const grandTotal = Math.round((subtotal + vatAmount + charges) * 100) / 100;

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart: items.map((i) => ({ item_code: i.item_code, qty: i.qty })),
          ...values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Checkout failed. Please try again.");
        return;
      }
      if (data.redirect_url) {
        window.location.href = data.redirect_url;
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="container py-20 text-center">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Button asChild className="mt-4">
          <Link href="/products">Browse products</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-10">
      <h1 className="text-3xl font-bold">Checkout</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Fulfilment method */}
          <Card>
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold">Fulfilment method</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(["Delivery", "Collection"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMethod(m);
                      form.setValue("fulfilment_method", m);
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      method === m ? "border-brand-700 bg-brand-50" : "hover:bg-muted"
                    }`}
                  >
                    <p className="font-semibold">{m === "Delivery" ? "Home delivery" : "Collect in person"}</p>
                    <p className="text-sm text-muted-foreground">
                      {m === "Delivery" ? "We deliver to your address" : "Pick up your order"}
                    </p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Payment method */}
          <Card>
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold">Payment method</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { value: "Mobile Money", label: "Mobile Money", hint: "MTN / Airtel Money" },
                    { value: "Bank", label: "Bank transfer", hint: "Pay to our bank account" },
                  ] as { value: PaymentMethod; label: string; hint: string }[]
                ).map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      setPayMethod(m.value);
                      form.setValue("payment_method", m.value);
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      payMethod === m.value ? "border-brand-700 bg-brand-50" : "hover:bg-muted"
                    }`}
                  >
                    <p className="flex items-center gap-2 font-semibold">
                      {m.value === "Mobile Money" ? (
                        <Smartphone className="h-4 w-4" />
                      ) : (
                        <Banknote className="h-4 w-4" />
                      )}
                      {m.label}
                    </p>
                    <p className="text-sm text-muted-foreground">{m.hint}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Contact */}
          <Card>
            <CardContent className="space-y-4 p-6">
              <h2 className="text-lg font-semibold">Contact details</h2>
              <div className="grid gap-4">
                <div className="space-y-2">
                  <Label htmlFor="contact_phone">Phone number</Label>
                  <Input id="contact_phone" placeholder="+256 7XX XXX XXX" {...form.register("contact_phone")} />
                  {form.formState.errors.contact_phone && (
                    <p className="text-sm text-destructive">{form.formState.errors.contact_phone.message}</p>
                  )}
                </div>
                {email && <p className="text-sm text-muted-foreground">Email: {email}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Delivery or collection fields */}
          <Card>
            <CardContent className="space-y-4 p-6">
              <h2 className="text-lg font-semibold">
                {method === "Delivery" ? "Delivery address" : "Collection details"}
              </h2>
              {method === "Delivery" ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="delivery_address_line">Address</Label>
                    <Input id="delivery_address_line" placeholder="Street / plot" {...form.register("delivery_address_line")} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="district">District</Label>
                      <Input id="district" placeholder="e.g. Kampala" {...form.register("district")} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city_town">City / Town</Label>
                      <Input id="city_town" placeholder="e.g. Kampala" {...form.register("city_town")} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="delivery_instructions">Delivery instructions</Label>
                    <Textarea id="delivery_instructions" placeholder="Optional" {...form.register("delivery_instructions")} />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="collection_location">Collection location</Label>
                    <Input id="collection_location" placeholder="e.g. Debenox Coffee store, Kampala" {...form.register("collection_location")} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="collection_instructions">Collection instructions</Label>
                    <Textarea id="collection_instructions" placeholder="Optional" {...form.register("collection_instructions")} />
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {error && (
            <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {submitting ? "Processing…" : `Place order · ${formatUGX(grandTotal)}`}
          </Button>
        </form>

        {/* Summary */}
        <div>
          <Card>
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold">Order summary</h2>
              <Separator className="my-4" />
              <div className="space-y-2">
                {items.map((i) => (
                  <div key={i.item_code} className="flex justify-between text-sm">
                    <span>{i.name} × {i.qty}</span>
                    <span>{formatUGX(i.rate * i.qty)}</span>
                  </div>
                ))}
              </div>
              <Separator className="my-4" />
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatUGX(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">VAT ({vatRate}%)</span>
                  <span>{formatUGX(vatAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{method === "Delivery" ? "Delivery fee" : "Collection"}</span>
                  <span>{method === "Delivery" ? formatUGX(charges) : "Free"}</span>
                </div>
              </div>
              <Separator className="my-4" />
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span>{formatUGX(grandTotal)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
