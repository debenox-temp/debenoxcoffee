import { AccountNav } from "@/components/account/account-nav";
import type { Session } from "@/lib/auth/session";

export function AccountShell({
  session,
  title,
  children,
}: {
  session: Session;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="container py-10">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Signed in as {session.email}</p>
      <div className="mt-8 grid gap-8 md:grid-cols-[220px_1fr]">
        <aside>
          <AccountNav />
        </aside>
        <div>{children}</div>
      </div>
    </div>
  );
}
