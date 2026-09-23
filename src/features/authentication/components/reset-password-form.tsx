"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { resetPasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { apiClient, ApiError } from "@/lib/api-client";

type Values = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: searchParams.get("token") ?? "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: Values) {
    setSubmitting(true);
    try {
      await apiClient.post("/api/auth/reset-password", values);
      toast.success("Password reset. Please sign in.");
      router.push("/login");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Reset failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="token">Reset token</Label>
        <Input id="token" placeholder="Paste the token from your email" {...register("token")} />
        <FieldError message={errors.token?.message} />
      </div>
      <div>
        <Label htmlFor="newPassword">New password</Label>
        <Input id="newPassword" type="password" autoComplete="new-password" {...register("newPassword")} />
        <FieldError message={errors.newPassword?.message} />
      </div>
      <div>
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input id="confirmPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
        <FieldError message={errors.confirmPassword?.message} />
      </div>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={submitting}>
        Reset password
      </Button>
    </form>
  );
}
