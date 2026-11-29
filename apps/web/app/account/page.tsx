import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { AuthRecoveryBoundary } from '@/components/shared/auth-recovery-boundary';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { getServerSession } from '@/lib/server/gateway';

export default async function AccountPage() {
  const session = await getServerSession();
  if (session.status === 'expired') {
    return <AuthRecoveryBoundary mode="expired" />;
  }
  if (session.status !== 'authenticated') {
    redirect('/login?next=/account');
  }

  const { user } = session;

  return (
    <DashboardShell user={user} title="Account settings">
      <div className="max-w-2xl flex flex-col gap-lg">
        <Card>
          <CardHeader>
            <h2 className="font-headline text-headline-sm text-on-surface">Profile information</h2>
          </CardHeader>
          <CardContent className="flex flex-col gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Full name</span>
              <span className="font-body text-body-lg text-on-surface">{user.name}</span>
            </div>
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Email address</span>
              <span className="font-body text-body-lg text-on-surface">{user.email}</span>
            </div>
            <div className="flex items-center justify-between pt-sm border-t border-border-muted">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-muted-stone">Account role</span>
                <Badge variant="status">{user.role}</Badge>
              </div>
              <div className="flex flex-col gap-xs items-end">
                <span className="font-label text-label-sm text-muted-stone">Status</span>
                <Badge variant={user.active ? 'success' : 'error'}>
                  {user.active ? 'Active' : 'Suspended'}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="rounded-md border border-border-muted bg-surface p-lg flex flex-col gap-xs">
          <h3 className="font-headline text-title-md text-on-surface">
            Profile &amp; password changes
          </h3>
          <p className="font-body text-body-md text-muted-stone">
            Self-service profile editing and password reset endpoints are not included in API v1.
            Contact an administrator if your role or account status needs updating.
          </p>
        </div>
      </div>
    </DashboardShell>
  );
}
