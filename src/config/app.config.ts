import { env } from "@/config/env";

/** Brand + application level configuration (never hardcode these in components). */
export const appConfig = {
  get name() {
    return env().APP_NAME;
  },
  get url() {
    return env().APP_URL;
  },
  tagline: "AI powered fair recruitment platform",
  description:
    "FairHire evaluates candidates only on skills, projects, experience and proof of work - never on identity.",
  supportEmail: "support@fairhire.app",
  pagination: { defaultLimit: 20, maxLimit: 100 },
} as const;
