import { requireAdmin } from "@/lib/auth/session";
import { UsersManager } from "@/components/admin/users-manager";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-sm text-muted-foreground">Manage login accounts and reset passwords</p>
      </div>
      <UsersManager currentUserId={session.sub} />
    </div>
  );
}
