import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { DASHBOARD_HOME } from "@/constants";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const user = await authService.currentUser();
  if (user) redirect(DASHBOARD_HOME[user.role]);

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="blob left-[-12%] top-[-10%] h-[380px] w-[380px] bg-[var(--primary)]" />
        <div className="blob bottom-[-14%] right-[-6%] h-[340px] w-[340px] bg-[var(--accent)]" style={{ animationDelay: "4s" }} />
      </div>

      <div className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold">FairHire</span>
          </Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>

      <div className="relative hidden items-center justify-center border-l border-[var(--border)] bg-[var(--surface)] p-12 lg:flex">
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Evaluation that survives <span className="gradient-text">scrutiny</span>.
          </h2>
          <p className="mt-4 text-[var(--muted-foreground)]">
            Identity signals are removed before scoring. Every number ships with the evidence behind it, so hiring
            decisions are explainable to candidates, recruiters and regulators alike.
          </p>
          <ul className="mt-8 space-y-4 text-sm">
            {[
              "Bias shield masks 12 identity signal classes",
              "Skills 40% · Experience 25% · Projects 20% · Education 10% · Certifications 5%",
              "GitHub, LeetCode and portfolio intelligence built in",
              "Full audit trail across every AI agent invocation",
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                <span className="text-[var(--muted-foreground)]">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
