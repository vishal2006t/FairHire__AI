import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DASHBOARD_HOME } from "@/constants";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Page not found · FairHire" };

export default async function NotFound() {
  const user = await authService.currentUser();
  const home = user ? DASHBOARD_HOME[user.role] : "/";

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="blob left-[-8%] top-[-10%] h-[320px] w-[320px] bg-[var(--primary)]" />
        <div className="blob bottom-[-12%] right-[-6%] h-[300px] w-[300px] bg-[var(--accent)]" style={{ animationDelay: "3s" }} />
      </div>

      <Card className="gradient-border w-full max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]">
            <Compass className="h-6 w-6" />
          </div>
          <p className="text-5xl font-semibold tracking-tight">404</p>
          <h1 className="text-xl font-semibold">We could not find that page</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            The link may be outdated, or the resource may have been deleted. Nothing on your account has changed.
          </p>
          <Link href={home} className="mt-2">
            <Button variant="gradient"><ArrowLeft className="h-4 w-4" /> {user ? "Back to my dashboard" : "Back to home"}</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
