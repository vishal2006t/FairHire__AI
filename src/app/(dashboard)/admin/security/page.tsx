import { AlertTriangle, Inbox, Mail, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { auditRepository } from "@/db/repositories/platform.repository";
import { emailRepository } from "@/db/repositories/token.repository";
import { authService } from "@/services/auth/auth.service";
import { emailService } from "@/services/email/email.service";
import { formatRelative, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Security centre · FairHire" };

function actionTone(action: string) {
  if (action.includes("FAILED") || action.includes("DELETED") || action.includes("SUSPENDED")) return "danger" as const;
  if (action.includes("CREATED") || action.includes("LOGIN")) return "success" as const;
  if (action.includes("PASSWORD") || action.includes("INVITE")) return "warning" as const;
  return "primary" as const;
}

/**
 * CEO security console: the invitation/reset outbox plus the full audit trail.
 * Queued messages remain retrievable here when SMTP is not configured.
 */
export default async function SecurityCentrePage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/login");

  const [outbox, counts, audit] = await Promise.all([
    emailRepository.list(30),
    emailRepository.statusCounts(),
    auditRepository.recentWithActor(40),
  ]);

  return (
    <div className="space-y-6">
      <SectionHeading title="Security centre" description="Outbound credentials and the immutable activity trail." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Emails sent" value={counts.SENT ?? 0} hint="Delivered over SMTP" tone="success" icon={<Mail className="h-5 w-5" />} />
        <StatCard label="Queued" value={counts.QUEUED ?? 0} hint={emailService.isConfigured ? "Awaiting delivery" : "SMTP not configured"} tone="warning" icon={<Inbox className="h-5 w-5" />} />
        <StatCard label="Failed" value={counts.FAILED ?? 0} hint="Delivery errors" tone="danger" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Audit events" value={audit.length} hint="Most recent window" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      {!emailService.isConfigured ? (
        <Card className="gradient-border">
          <CardContent className="flex items-start gap-3 pt-5 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
            <p className="text-[var(--muted-foreground)]">
              SMTP is not configured, so invitations and reset links are held in the outbox instead of being sent. Set{" "}
              <code className="rounded bg-[var(--surface-muted)] px-1">SMTP_HOST</code>,{" "}
              <code className="rounded bg-[var(--surface-muted)] px-1">SMTP_USER</code> and{" "}
              <code className="rounded bg-[var(--surface-muted)] px-1">SMTP_PASSWORD</code> to enable delivery. Nothing is lost in
              the meantime — the full message body is stored below.
            </p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Email outbox</CardTitle>
          <CardDescription>Every invitation and reset message is persisted before delivery is attempted.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {outbox.length === 0 ? (
            <EmptyState icon={<Inbox className="h-5 w-5" />} title="Outbox is empty" description="Invitations and password resets will appear here." />
          ) : (
            outbox.map((message) => (
              <details key={message.id} className="rounded-xl border border-[var(--border)] p-3">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{message.subject}</span>
                  <span className="text-[var(--muted-foreground)]">{message.recipient}</span>
                  <Badge
                    tone={message.status === "SENT" ? "success" : message.status === "FAILED" ? "danger" : "warning"}
                    className="ml-auto"
                  >
                    {message.status.toLowerCase()}
                  </Badge>
                  <span className="text-xs text-[var(--muted-foreground)]">{formatRelative(message.createdAt.toISOString())}</span>
                </summary>
                <pre className="scroll-thin mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[var(--surface-muted)] p-3 text-xs">
                  {message.body}
                </pre>
                {message.error ? <p className="mt-2 text-xs text-[var(--danger)]">{message.error}</p> : null}
              </details>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audit trail</CardTitle>
          <CardDescription>Authentication, HR governance and tenant changes, with the acting user resolved.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto scroll-thin">
          {audit.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">No recorded activity yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                  <th className="pb-2">Action</th>
                  <th className="pb-2">Actor</th>
                  <th className="pb-2">IP</th>
                  <th className="pb-2">When</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((entry) => (
                  <tr key={entry.id} className="border-t border-[var(--border)]">
                    <td className="py-2.5">
                      <Badge tone={actionTone(entry.action)}>{titleCase(entry.action)}</Badge>
                    </td>
                    <td className="py-2.5">
                      <p className="font-medium">{entry.actorName ?? "System"}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{entry.actorEmail ?? "—"}</p>
                    </td>
                    <td className="py-2.5 text-xs text-[var(--muted-foreground)]">{entry.ipAddress ?? "—"}</td>
                    <td className="py-2.5 text-xs text-[var(--muted-foreground)]">{formatRelative(entry.createdAt.toISOString())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
