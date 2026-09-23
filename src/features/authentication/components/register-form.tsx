"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { registerSchema } from "@/features/authentication/validation/auth.schema";
import { apiClient, ApiError } from "@/lib/api-client";
import type { AuthResult } from "@/services/auth/auth.service";
import type { z } from "zod";

type RegisterValues = z.infer<typeof registerSchema>;

/**
 * Public sign-up is candidate-only.
 * HR accounts are created by the CEO from HR Management; the super admin is
 * bootstrapped from configuration.
 */
export function RegisterForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: RegisterValues) {
    setSubmitting(true);
    try {
      const result = await apiClient.post<AuthResult>("/api/auth/register", values);
      // Flag this session so the dashboard can greet a brand-new account
      // with "Welcome to FairHire, [name]..." instead of "Welcome back...".
      try {
        sessionStorage.setItem("fairhire-new-user", values.name.split(" ")[0] || values.name);
      } catch {
        // sessionStorage may be unavailable in some privacy modes; greeting falls back.
      }
      toast.success("Account created");
      router.push(result.redirectTo);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="name">Full name</Label>
        <Input id="name" placeholder="Alex Morgan" autoComplete="name" {...register("name")} />
        <FieldError message={errors.name?.message} />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" {...register("email")} />
        <FieldError message={errors.email?.message} />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" {...register("password")} />
        <FieldError message={errors.password?.message} />
      </div>

      <div className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--muted-foreground)]">
        Candidate accounts only. Recruiter (HR) accounts are issued by your organisation&apos;s administrator and arrive by
        invitation email.
      </div>

      <p className="text-xs text-[var(--muted-foreground)]">
        Your name is used for your account only. It is never visible to the evaluation engine.
      </p>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={submitting}>
        Create candidate account
      </Button>
    </form>
  );
}
