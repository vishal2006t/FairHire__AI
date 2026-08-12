type LogLevel = "debug" | "info" | "warn" | "error";

interface LogPayload {
  [key: string]: unknown;
}

const REDACTED_KEYS = ["password", "passwordHash", "token", "apiKey", "authorization", "secret"];

function redact(payload: LogPayload): LogPayload {
  return Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [
      key,
      REDACTED_KEYS.some((k) => key.toLowerCase().includes(k.toLowerCase())) ? "[redacted]" : value,
    ]),
  );
}

/** Structured, secret-safe logger. Swap the sink for Datadog/Sentry later. */
function write(level: LogLevel, message: string, payload: LogPayload = {}): void {
  const entry = JSON.stringify({
    level,
    message,
    ...redact(payload),
    timestamp: new Date().toISOString(),
  });
  if (level === "error") console.error(entry);
  else if (level === "warn") console.warn(entry);
  else console.log(entry);
}

export const logger = {
  debug: (message: string, payload?: LogPayload) => write("debug", message, payload),
  info: (message: string, payload?: LogPayload) => write("info", message, payload),
  warn: (message: string, payload?: LogPayload) => write("warn", message, payload),
  error: (message: string, payload?: LogPayload) => write("error", message, payload),
};
