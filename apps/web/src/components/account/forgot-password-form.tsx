"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, Loader2, MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({ identifier: z.string().min(1, "Username or email is required") });

export function ForgotPasswordForm() {
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [resetUrl, setResetUrl] = React.useState<string | null>(null);

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { identifier: "" } });

  async function onSubmit(values: { identifier: string }) {
    setSubmitting(true);
    setError(null);
    setResetUrl(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to reset password.");
        return;
      }
      setResetUrl(data.resetUrl ?? null);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (resetUrl) {
    return (
      <div className="container flex justify-center py-16">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-4 p-6 text-center">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="text-xl font-semibold">Reset link ready</h2>
            <p className="text-sm text-muted-foreground">
              Use the link below to choose a new password. In production this link is sent by email.
            </p>
            <a
              href={resetUrl}
              className="block break-all rounded-md bg-muted p-3 text-sm text-brand-700 underline"
            >
              {resetUrl}
            </a>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-white">
            <KeyRound className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Reset password</CardTitle>
          <CardDescription>Enter your username or email to receive a reset link</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identifier">Username or email</Label>
              <Input id="identifier" placeholder="admin" {...form.register("identifier")} />
              {form.formState.errors.identifier && (
                <p className="text-sm text-destructive">{form.formState.errors.identifier.message}</p>
              )}
            </div>

            {error && (
              <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Send reset link
            </Button>
          </form>

          <div className="mt-4 text-center text-sm text-muted-foreground">
            <Link href="/account/login" className="text-brand-700 hover:underline">
              Back to sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
