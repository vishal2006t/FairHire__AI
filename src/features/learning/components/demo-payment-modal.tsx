"use client";

import { CheckCircle2, CreditCard, Lock, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import type { LearningCourse } from "@/constants/learning-data";

export interface DemoPaymentModalProps {
  course: LearningCourse;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function DemoPaymentModal({
  course,
  isOpen,
  onClose,
  onSuccess,
}: DemoPaymentModalProps) {
  const [cardNumber, setCardNumber] = useState("4242 •••• •••• 4242");
  const [name, setName] = useState("Demo Student");
  const [expiry, setExpiry] = useState("12/28");
  const [cvv, setCvv] = useState("888");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  async function handlePay() {
    setIsProcessing(true);
    try {
      await apiClient.post(`/api/learning/${course.id}/unlock`, {
        cardNumber,
        name,
        expiry,
        cvv,
      });

      setIsSuccess(true);
      toast.success("Demo payment successful!");
      setTimeout(() => {
        onSuccess();
        onClose();
        setIsSuccess(false);
      }, 1400);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Payment simulation failed");
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl animate-in zoom-in-95">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
        >
          <X className="h-4 w-4" />
        </button>

        {!isSuccess ? (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge tone="accent" className="text-xs">
                  💎 Demo Payment Gateway
                </Badge>
                <span className="text-[11px] text-[var(--muted-foreground)]">No real charge</span>
              </div>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Unlock {course.title}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                Gain full access to all curriculum modules, AI Trainer questions, and project assignments.
              </p>
            </div>

            {/* Price Summary */}
            <div className="flex items-center justify-between rounded-xl border border-[var(--primary)]/30 bg-[color-mix(in_oklab,var(--primary)_10%,transparent)] p-3.5">
              <div>
                <span className="text-xs font-semibold text-[var(--foreground)]">Total Due:</span>
                <p className="text-[11px] text-[var(--muted-foreground)]">Demo simulation only</p>
              </div>
              <span className="text-xl font-extrabold text-[var(--primary)]">
                ₹{course.price}
              </span>
            </div>

            {/* Mock Card Form */}
            <div className="space-y-3">
              <div>
                <Label htmlFor="card-num" className="text-xs">Card Number</Label>
                <div className="relative mt-1">
                  <Input
                    id="card-num"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="pl-8 text-xs font-mono"
                  />
                  <CreditCard className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                </div>
              </div>

              <div>
                <Label htmlFor="card-name" className="text-xs">Cardholder Name</Label>
                <Input
                  id="card-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-xs mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="card-exp" className="text-xs">Expiry</Label>
                  <Input
                    id="card-exp"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="text-xs mt-1 font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="card-cvv" className="text-xs">CVV</Label>
                  <Input
                    id="card-cvv"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    className="text-xs mt-1 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Security note & Pay button */}
            <div className="space-y-2 pt-2">
              <Button
                type="button"
                variant="gradient"
                size="lg"
                loading={isProcessing}
                onClick={handlePay}
                className="w-full text-sm font-semibold"
              >
                <Lock className="h-4 w-4 mr-1.5" /> Pay ₹{course.price} (Mock Simulation)
              </Button>
              <p className="text-center text-[10px] text-[var(--muted-foreground)]">
                🔒 Safe Demo Environment · Zero real money processed
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-6 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[var(--success)] animate-in zoom-in">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              🎉 Payment Successful!
            </h3>
            <p className="text-xs text-[var(--muted-foreground)] max-w-xs mx-auto">
              Demo purchase completed successfully. The course is now fully unlocked for your account.
            </p>
            <div className="pt-2">
              <Badge tone="success" className="text-xs font-semibold">
                Course Unlocked
              </Badge>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
