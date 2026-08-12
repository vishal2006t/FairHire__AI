"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { changePasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { apiClient, ApiError } from "@/lib/api-client";
import type { AuthResult } from "@/services/auth/auth.service";

type Values = z.infer<typeof changePasswordSchema>;

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: Values) {
    setSubmitting(true);
    try {
      const result = await apiClient.patch<AuthResult>("/api/auth/change-password", values);
      toast.success("Password updated");
      router.push(result.redirectTo);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not update password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="currentPassword">{forced ? "Temporary password" : "Current password"}</Label>
        <Input id="currentPassword" type="password" autoComplete="current-password" {...register("currentPassword")} />
        <FieldError message={errors.currentPassword?.message} />
      </div>
      <div>
        <Label htmlFor="newPassword">New password</Label>
        <Input id="newPassword" type="password" autoComplete="new-password" placeholder="Min 10 chars, upper, lower and a number" {...register("newPassword")} />
        <FieldError message={errors.newPassword?.message} />
      </div>
      <div>
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input id="confirmPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
        <FieldError message={errors.confirmPassword?.message} />
      </div>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={submitting}>
        Update password
      </Button>
    </form>
  );
}
