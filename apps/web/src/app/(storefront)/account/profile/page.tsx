import { AccountShell } from "@/components/account/account-shell";
import { ProfileForm } from "@/components/account/profile-form";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { requireCustomer } from "@/lib/auth/session";
import { getCustomerProfile } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireCustomer();
  const profile = await getCustomerProfile(session.sub);

  return (
    <AccountShell session={session} title="My profile">
      <div className="space-y-6">
        <ProfileForm sub={session.sub} profile={profile} />
        <ChangePasswordForm />
      </div>
    </AccountShell>
  );
}
