import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/features/authentication/components/login-form";

export const metadata = { title: "Sign in · FairHire" };

export default function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Sign in to continue to your FairHire workspace.</p>
      <div className="mt-8">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-[var(--muted-foreground)]">
        New to FairHire?{" "}
        <Link href="/register" className="font-medium text-[var(--primary)] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
