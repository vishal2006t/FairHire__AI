import { z } from "zod";

/**
 * Centralised, validated environment access.
 * Nothing in the codebase may read process.env directly
 * except this file.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // MongoDB Atlas
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required"),

  APP_NAME: z.string().default("FairHire"),
  APP_URL: z.string().default("http://localhost:3000"),

  // Security
  JWT_SECRET: z
    .string()
    .min(16)
    .default("fairhire-development-secret-key-change-me"),

  JWT_ACCESS_EXPIRES_IN: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24),

  JWT_REFRESH_EXPIRES_IN: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 30),

  COOKIE_NAME: z.string().default("fairhire_token"),
  REFRESH_COOKIE_NAME: z.string().default("fairhire_refresh"),

  RESET_TOKEN_TTL: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60),

  INVITE_TOKEN_TTL: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 7),

  // Super Admin
  SUPER_ADMIN_NAME: z.string().default("FairHire CEO"),

  SUPER_ADMIN_EMAIL: z
    .string()
    .email()
    .default("ceo@fairhire.app"),

  SUPER_ADMIN_PASSWORD: z
    .string()
    .min(8)
    .optional(),

  // OpenRouter AI
  OPENROUTER_API_KEY: z.string().optional(),

  OPENROUTER_BASE_URL: z
    .string()
    .default("https://openrouter.ai/api/v1"),

  OPENROUTER_MODEL: z
    .string()
    .default("openai/gpt-4o-mini"),

  OPENROUTER_VISION_MODEL: z
    .string()
    .default("openai/gpt-4o-mini"),

  AI_TIMEOUT: z.coerce
    .number()
    .int()
    .positive()
    .default(45_000),

  AI_MAX_TOKENS: z.coerce
    .number()
    .int()
    .positive()
    .default(2400),

  AI_TEMPERATURE: z.coerce
    .number()
    .min(0)
    .max(2)
    .default(0.2),

  AI_RETRY_COUNT: z.coerce
    .number()
    .int()
    .min(0)
    .max(5)
    .default(2),

  // Uploads
  MAX_UPLOAD_SIZE: z.coerce
    .number()
    .int()
    .positive()
    .default(8 * 1024 * 1024),

  UPLOAD_PATH: z.string().default("./.uploads"),

  // External services
  GITHUB_TOKEN: z.string().optional(),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60_000),

  RATE_LIMIT_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(60),

  RATE_LIMIT_AUTH_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(15),

  RATE_LIMIT_AI_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(20),

  // SMTP
  SMTP_HOST: z.string().optional(),

  SMTP_PORT: z.coerce
    .number()
    .int()
    .positive()
    .optional(),

  SMTP_USER: z.string().optional(),

  SMTP_PASSWORD: z.string().optional(),

  MAIL_FROM: z
    .string()
    .default("no-reply@fairhire.app"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function env(): AppEnv {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map(
        (i) => `${i.path.join(".")}: ${i.message}`,
      )
      .join("; ");

    throw new Error(
      `Invalid environment configuration -> ${issues}`,
    );
  }

  cached = parsed.data;

  return cached;
}