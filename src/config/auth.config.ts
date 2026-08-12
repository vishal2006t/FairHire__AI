import { env } from "@/config/env";

export const authConfig = {
  get secret() {
    return new TextEncoder().encode(env().JWT_SECRET);
  },
  get accessTokenTtl() {
    return env().JWT_ACCESS_EXPIRES_IN;
  },
  get refreshTokenTtl() {
    return env().JWT_REFRESH_EXPIRES_IN;
  },
  get cookieName() {
    return env().COOKIE_NAME;
  },
  get refreshCookieName() {
    return env().REFRESH_COOKIE_NAME;
  },
  get resetTokenTtl() {
    return env().RESET_TOKEN_TTL;
  },
  get inviteTokenTtl() {
    return env().INVITE_TOKEN_TTL;
  },
  issuer: "fairhire",
  audience: "fairhire-app",
  bcryptRounds: 12,
  temporaryPasswordLength: 14,
  cookieOptions(maxAge: number) {
    return {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: env().NODE_ENV === "production",
      path: "/",
      maxAge,
    };
  },
} as const;
