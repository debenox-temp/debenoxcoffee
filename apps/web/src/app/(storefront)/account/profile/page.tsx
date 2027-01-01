import { AccountShell } from "@/components/account/account-shell";
import { ProfileForm } from "@/components/account/profile-form";
import { requireSession } from "@/lib/auth/session";
import { getCustomerProfile } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireSession();
  const profile = await getCustomerProfile(session.sub);

  return (
    <AccountShell session={session} title="My profile">
      <ProfileForm sub={session.sub} profile={profile} />
    </AccountShell>
  );
}
