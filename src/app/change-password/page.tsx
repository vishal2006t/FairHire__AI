import { KeyRound, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordForm } from "@/features/authentication/components/change-password-form";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Change password · FairHire" };

/**
 * Mandatory rotation screen. Provisioned accounts (HR first login, CEO reset)
 * are held here by the edge middleware until a new password is set.
 */
export default async function ChangePasswordPage() {
  const user = await authService.currentUser();
  if (!user) redirect("/login");

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="blob left-[-10%] top-[-10%] h-[360px] w-[360px] bg-[var(--primary)]" />
        <div className="blob bottom-[-12%] right-[-8%] h-[320px] w-[320px] bg-[var(--accent)]" style={{ animationDelay: "4s" }} />
      </div>

      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold">FairHire</span>
          </span>
          <ThemeToggle />
        </div>

        <Card className="gradient-border">
          <CardHeader>
            <div className="mb-2 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]">
                <KeyRound className="h-4 w-4" />
              </span>
              <Badge tone={user.mustChangePassword ? "warning" : "primary"}>
                {user.mustChangePassword ? "Action required" : user.role.replace("_", " ").toLowerCase()}
              </Badge>
            </div>
            <CardTitle>{user.mustChangePassword ? "Set your permanent password" : "Change your password"}</CardTitle>
            <CardDescription>
              {user.mustChangePassword
                ? "Your account was provisioned with a temporary password. Choose a new one to continue."
                : "Use at least 10 characters with upper case, lower case and a number."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm forced={user.mustChangePassword} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
