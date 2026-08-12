"use client";

import { AlertTriangle, LifeBuoy, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Route-level error boundary.
 * Shows a recoverable message and the digest only - stack traces and internal
 * details never reach the browser.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Hook point for Sentry / OpenTelemetry.
    console.error("route.error", { digest: error.digest });
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <Card className="gradient-border w-full max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--warning)_16%,transparent)] text-[var(--warning)]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            We hit an unexpected problem loading this view. Your data is safe — retrying usually resolves it.
          </p>
          {error.digest ? (
            <code className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 text-xs text-[var(--muted-foreground)]">
              Reference: {error.digest}
            </code>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <Button variant="gradient" onClick={reset}><RotateCcw className="h-4 w-4" /> Try again</Button>
            <Link href="/">
              <Button variant="outline"><LifeBuoy className="h-4 w-4" /> Go to home</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
