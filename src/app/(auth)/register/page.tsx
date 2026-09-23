import Link from "next/link";
import { RegisterForm } from "@/features/authentication/components/register-form";

export const metadata = { title: "Create account · FairHire" };

export default function RegisterPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Start evaluating - or being evaluated - on merit alone.</p>
      <div className="mt-8">
        <RegisterForm />
      </div>
      <p className="mt-6 text-sm text-[var(--muted-foreground)]">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
