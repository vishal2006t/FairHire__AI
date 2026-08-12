"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { forgotPasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { apiClient, ApiError } from "@/lib/api-client";

type Values = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  async function onSubmit(values: Values) {
    setSubmitting(true);
    try {
      await apiClient.post("/api/auth/forgot-password", values);
      setSent(true);
      toast.success("If that account exists, a reset link has been issued.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">
        <p className="font-medium">Check your inbox</p>
        <p className="mt-1 text-[var(--muted-foreground)]">
          If an account matches that address, a single-use reset link has been issued. It expires in one hour.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">Account email</Label>
        <Input id="email" type="email" autoComplete="username" placeholder="ceo@company.com" {...register("email")} />
        <FieldError message={errors.email?.message} />
      </div>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={submitting}>
        Send reset link
      </Button>
    </form>
  );
}
