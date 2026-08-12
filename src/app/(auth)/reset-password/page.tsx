import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/authentication/components/reset-password-form";

export const metadata = { title: "Set a new password · FairHire" };

export default function ResetPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Reset links are single use and expire after one hour.</p>
      <div className="mt-8">
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-[var(--muted-foreground)]">
        <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
