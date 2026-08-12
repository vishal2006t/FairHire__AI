import { SignJWT, jwtVerify } from "jose";
import { authConfig } from "@/config/auth.config";
import { UnauthorizedError } from "@/lib/errors";
import type { UserRole } from "@/constants";

export interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  companyId?: string | null;
  /** Surfaces the forced password-change state to the edge middleware. */
  mustChangePassword?: boolean;
  type: "access" | "refresh";
}

/** Creates a signed JWT. Secrets never leave the server boundary. */
export async function signToken(payload: Omit<SessionPayload, "type">, type: "access" | "refresh"): Promise<string> {
  const ttl = type === "access" ? authConfig.accessTokenTtl : authConfig.refreshTokenTtl;
  return new SignJWT({ ...payload, type })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(authConfig.issuer)
    .setAudience(authConfig.audience)
    .setExpirationTime(`${ttl}s`)
    .sign(authConfig.secret);
}

export async function verifyToken(token: string): Promise<SessionPayload> {
  try {
    const { payload } = await jwtVerify<SessionPayload>(token, authConfig.secret, {
      issuer: authConfig.issuer,
      audience: authConfig.audience,
    });
    return payload;
  } catch {
    throw new UnauthorizedError("Session expired or invalid. Please sign in again.");
  }
}
