import { ArrowLeft, LifeBuoy, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appConfig } from "@/config/app.config";
import { DASHBOARD_HOME } from "@/constants";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Access restricted · FairHire" };

/**
 * Friendly no-access page.
 *
 * Also the terminus for the middleware loop guard: any role whose landing route
 * is itself protected ends up here with a clear explanation instead of an
 * infinite redirect.
 */
export default async function ForbiddenPage() {
  const user = await authService.currentUser();
  const home = user ? DASHBOARD_HOME[user.role] : "/login";
  const hasWorkspace = Boolean(user) && home !== "/403";

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="blob left-[-10%] top-[-10%] h-[340px] w-[340px] bg-[var(--danger)]" />
        <div className="blob bottom-[-12%] right-[-8%] h-[300px] w-[300px] bg-[var(--primary)]" style={{ animationDelay: "4s" }} />
      </div>

      <Card className="gradient-border w-full max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--danger)_14%,transparent)] text-[var(--danger)]">
            <LockKeyhole className="h-6 w-6" />
          </div>
          <p className="text-5xl font-semibold tracking-tight">403</p>
          <h1 className="text-xl font-semibold">Access restricted</h1>

          {user && !hasWorkspace ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              Your account uses the <strong>{user.role.replace("_", " ").toLowerCase()}</strong> role, which does not have a
              workspace provisioned yet. Ask your administrator to assign you a role with access, or sign in with a different
              account.
            </p>
          ) : (
            <p className="text-sm text-[var(--muted-foreground)]">
              You do not have permission to view this area. If you believe this is a mistake, your administrator can adjust
              your role or permissions.
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {hasWorkspace ? (
              <Link href={home}>
                <Button variant="gradient"><ArrowLeft className="h-4 w-4" /> Back to my dashboard</Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button variant="gradient">Sign in with another account</Button>
              </Link>
            )}
            <a href={`mailto:${appConfig.supportEmail}`}>
              <Button variant="outline"><LifeBuoy className="h-4 w-4" /> Contact support</Button>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
