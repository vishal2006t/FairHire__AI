"use client";

/**
 * Last-resort boundary for failures in the root layout itself.
 * Must render its own <html>/<body> and cannot rely on providers or CSS tokens.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#060a16", color: "#eef2ff", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ display: "grid", minHeight: "100vh", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div style={{ maxWidth: 460 }}>
            <h1 style={{ fontSize: 22, marginBottom: 8 }}>FairHire is temporarily unavailable</h1>
            <p style={{ color: "#96a2bd", fontSize: 14, lineHeight: 1.6 }}>
              A critical error prevented the application from rendering. Please retry in a moment.
            </p>
            {error.digest ? <p style={{ color: "#5a6478", fontSize: 12 }}>Reference: {error.digest}</p> : null}
            <button
              type="button"
              onClick={reset}
              style={{
                marginTop: 20,
                padding: "10px 20px",
                borderRadius: 12,
                border: "none",
                background: "#3563f5",
                color: "#fff",
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
