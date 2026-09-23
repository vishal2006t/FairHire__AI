/**
 * Time helpers for the AI assistant.
 *
 * The assistant must never let the LLM guess the time - it always receives the
 * real current time formatted in Indian Standard Time (Asia/Kolkata) as
 * structured context, and time-only questions are answered deterministically
 * from the server clock.
 */

/** The timezone used for all assistant-facing timestamps. */
export const ASSISTANT_TIMEZONE = "Asia/Kolkata";
export const ASSISTANT_TIMEZONE_DISPLAY = "IST (Indian Standard Time)";

const TIME_KEYWORDS = [
  "what time",
  "current time",
  "time now",
  "time is it",
  "what is the time",
  "whats the time",
  "what's the time",
  "current time in india",
  "time in kolkata",
  "ist time",
  "the current time",
  "what time is it now",
];

/** True when the message is a standalone "what time is it?" style query. */
export function isTimeQuestion(message: string): boolean {
  const normalized = message.toLowerCase().replace(/[?]/g, "").trim();
  const words = normalized.split(/\s+/).filter((w) => w.length > 0);
  if (words.length > 12) return false;
  return TIME_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

/**
 * The real current time in Asia/Kolkata. Computed with Intl (independent of the
 * server's own timezone) so it is always correct for IST.
 */
export function currentTimeIST(): Date {
  const now = new Date();
  // Reconstruct the instant as if rendered in IST so callers can use it as a
  // plain Date representing the wall-clock in Kolkata. Intl gives us the parts
  // unambiguously regardless of the host timezone.
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ASSISTANT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return new Date(
    Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second")),
  );
}

/** Human readable current time in IST, e.g. "Friday, 14 August 2026, 09:30:45 AM IST". */
export function formatTimeIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ASSISTANT_TIMEZONE,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
}

/** Short date-only form: "14 Aug 2026" in IST. */
export function formatDateIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ASSISTANT_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(now);
}

/** Deterministic answer for a time question - uses the real clock, never AI. */
export function buildTimeAnswer(): string {
  return `### Current time
The current time in ${ASSISTANT_TIMEZONE_DISPLAY} is **${formatTimeIST()}**.

_Provided directly from the server clock in the ${ASSISTANT_TIMEZONE} timezone - not guessed by the model._`;
}