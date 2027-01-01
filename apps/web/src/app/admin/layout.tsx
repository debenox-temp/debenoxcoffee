import { redirect } from "next/navigation";
import { Coffee } from "lucide-react";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let session;
  try {
    session = await requireRole("administrator");
  } catch {
    redirect("/account/login?next=/admin");
  }

  return (
    <div className="grid min-h-screen md:grid-cols-[240px_1fr]">
      <aside className="hidden border-r bg-background md:block">
        <div className="flex h-16 items-center gap-2 border-b px-4 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Coffee className="h-4 w-4" />
          </span>
          <span>Debenox Admin</span>
        </div>
        <AdminNav />
      </aside>
      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-background px-6">
          <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground md:hidden">
            Admin
          </Link>
          <p className="text-sm text-muted-foreground">Administrator console</p>
          <p className="text-sm font-medium">{session.name}</p>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
