"use client";

import type { ApiResponse } from "@/types/api";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

async function parse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!payload) throw new ApiError("Unexpected server response", "BAD_RESPONSE", response.status);
  if (payload.status === "error") throw new ApiError(payload.message, payload.error, response.status);
  return payload.data;
}

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    return parse<T>(await fetch(path, { credentials: "same-origin" }));
  },
  async post<T>(path: string, body?: unknown): Promise<T> {
    return parse<T>(
      await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  },
  async put<T>(path: string, body: unknown): Promise<T> {
    return parse<T>(
      await fetch(path, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    );
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    return parse<T>(
      await fetch(path, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    );
  },
  async del<T>(path: string, body?: unknown): Promise<T> {
    return parse<T>(
      await fetch(path, {
        method: "DELETE",
        credentials: "same-origin",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
  },
  async upload<T>(path: string, formData: FormData): Promise<T> {
    return parse<T>(await fetch(path, { method: "POST", credentials: "same-origin", body: formData }));
  },
};
