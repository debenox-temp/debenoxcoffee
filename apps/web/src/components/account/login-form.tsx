"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Coffee, LogIn, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface LoginFormProps {
  demoMode: boolean;
  keycloakConfigured: boolean;
  next?: string;
}

export function LoginForm({ demoMode, keycloakConfigured, next }: LoginFormProps) {
  const searchParams = useSearchParams();
  const target = next ?? searchParams.get("next") ?? "/account";

  return (
    <div className="container flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Coffee className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Sign in to your Debenox Coffee account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {demoMode && (
            <Button asChild className="w-full" size="lg">
              <Link href={`/api/auth/login?demo=1&next=${encodeURIComponent(target)}`}>
                <Sparkles className="mr-2 h-4 w-4" /> Continue with demo account
              </Link>
            </Button>
          )}
          {keycloakConfigured && (
            <Button asChild className="w-full" size="lg">
              <Link href={`/api/auth/login?next=${encodeURIComponent(target)}`}>
                <LogIn className="mr-2 h-4 w-4" /> Sign in with Keycloak
              </Link>
            </Button>
          )}
          {!demoMode && !keycloakConfigured && (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
              Authentication is not configured. Set <code>DEMO_MODE=true</code> or Keycloak
              environment variables.
            </p>
          )}
          <div className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link href="/api/auth/register" className="text-brand-700 hover:underline">
              Create one
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
