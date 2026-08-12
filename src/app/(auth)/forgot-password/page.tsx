import Link from "next/link";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/features/authentication/components/forgot-password-form";

export const metadata = { title: "Forgot password · FairHire" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">
        Enter your account email and we will issue a single-use reset link.
      </p>
      <div className="mt-8">
        <Suspense fallback={null}>
          <ForgotPasswordForm />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-[var(--muted-foreground)]">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
