import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { ApiFailure, ApiSuccess } from "@/types/api";

export function success<T>(data: T, message = "Request successful", statusCode = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json(
    { status: "success" as const, message, data, timestamp: new Date().toISOString() },
    { status: statusCode },
  );
}

export function failure(message: string, error: string, statusCode = 400): NextResponse<ApiFailure> {
  return NextResponse.json(
    { status: "error" as const, message, error, timestamp: new Date().toISOString() },
    { status: statusCode },
  );
}

/** Single funnel for every thrown error - no stack traces ever reach clients. */
export function handleApiError(err: unknown, context: string): NextResponse<ApiFailure> {
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join(".") || "value"}: ${i.message}`).join("; ");
    return failure("Validation failed", message, 400);
  }
  if (err instanceof AppError) {
    if (err.statusCode >= 500) logger.error(context, { code: err.code, message: err.message });
    return failure(err.message, err.code, err.statusCode);
  }
  logger.error(context, { message: err instanceof Error ? err.message : "unknown error" });
  return failure("Something went wrong. Please try again.", "INTERNAL_ERROR", 500);
}
