import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/account/forgot-password-form";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-16 h-96 w-full max-w-md" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
