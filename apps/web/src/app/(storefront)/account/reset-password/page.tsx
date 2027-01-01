import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import { ResetPasswordForm } from "@/components/account/reset-password-form";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="container flex justify-center py-16">
        <div className="w-full max-w-md rounded-xl border bg-muted/50 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
          <p className="mt-2 font-medium">Invalid or missing reset link.</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-16 h-96 w-full max-w-md" />}>
      <ResetPasswordForm token={token} />
    </Suspense>
  );
}
