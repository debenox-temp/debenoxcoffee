import { Suspense } from "react";
import { LoginForm } from "@/components/account/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { hasKeycloakConfig, isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-16 h-96 w-full max-w-md" />}>
      <LoginForm demoMode={isDemoMode()} keycloakConfigured={hasKeycloakConfig()} next={next} />
    </Suspense>
  );
}
