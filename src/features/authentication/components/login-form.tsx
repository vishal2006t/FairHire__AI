"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { loginSchema, type LoginInput } from "@/features/authentication/validation/auth.schema";
import { apiClient, ApiError } from "@/lib/api-client";
import type { AuthResult } from "@/services/auth/auth.service";

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "CEO dashboard",
  ADMIN: "Admin dashboard",
  HR: "HR dashboard",
  CANDIDATE: "Candidate dashboard",
};

/**
 * Single sign-in surface for every role.
 * The server resolves the destination from the authenticated role, so the client
 * never decides authorisation - it only follows `redirectTo`.
 */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: LoginInput) {
    setSubmitting(true);
    try {
      const result = await apiClient.post<AuthResult>("/api/auth/login", values);
      if (result.mustChangePassword) {
        toast.info("Set a new password to continue");
        router.push("/change-password");
      } else {
        toast.success(`Welcome back · ${ROLE_LABEL[result.user.role] ?? "Dashboard"}`);
        const next = searchParams.get("next");
        router.push(next && next.startsWith(result.redirectTo) ? next : result.redirectTo);
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">Official email / user ID</Label>
        <Input id="email" type="email" autoComplete="username" placeholder="you@company.com" {...register("email")} />
        <FieldError message={errors.email?.message} />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="mb-1.5 text-xs text-[var(--primary)] hover:underline">
            Forgot password?
          </Link>
        </div>
        <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" {...register("password")} />
        <FieldError message={errors.password?.message} />
      </div>

      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={submitting}>
        Sign in
      </Button>

      <p className="text-center text-xs text-[var(--muted-foreground)]">
        One login for CEO, HR and candidates — you are routed to the right dashboard automatically.
      </p>
    </form>
  );
}
