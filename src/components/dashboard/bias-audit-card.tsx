import { CheckCircle2, EyeOff, Lock, Scale, ShieldAlert, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function BiasAuditCard() {
  const maskedAttributes = [
    { label: "Candidate Name & Initials", status: "Masked to Anonymous ID" },
    { label: "Gender & Honorifics", status: "Redacted via Regex & NLP" },
    { label: "Age, DOB & Birth Year", status: "Excluded from Scoring" },
    { label: "Postal Address & City", status: "Stripped in Pre-Processing" },
    { label: "Religion, Caste & Nationality", status: "Excluded from Taxonomy" },
    { label: "Photos & Personal Socials", status: "Removed Before Evaluation" },
  ];

  const auditMetrics = [
    {
      label: "Protected Attributes Used",
      value: "0",
      description: "Demographic factors in scoring function",
      tone: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Identity Fields Hidden",
      value: "Yes",
      description: "Masked until shortlist milestone",
      tone: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Skill-Based Evaluation",
      value: "100%",
      description: "Merit rubric & proof-of-work only",
      tone: "text-indigo-500",
      bg: "bg-indigo-500/10 border-indigo-500/20",
    },
    {
      label: "Human-in-the-Loop Review",
      value: "Enforced",
      description: "Zero automated hire/reject actions",
      tone: "text-amber-500",
      bg: "bg-amber-500/10 border-amber-500/20",
    },
  ];

  return (
    <Card className="gradient-border overflow-hidden">
      <CardHeader className="border-b border-[var(--border)] bg-[var(--surface-muted)] py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-[color-mix(in_oklab,var(--primary)_16%,transparent)] text-[var(--primary)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Bias-Aware Screening & Ethical AI Audit</CardTitle>
              <p className="text-xs text-[var(--muted-foreground)]">
                Cryptographic anonymity & merit-first scoring safeguards
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge tone="success">Audit Clean</Badge>
            <Badge tone="primary">Zero-Demographics Active</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* 4 Audit Metric Indicators */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {auditMetrics.map((m) => (
            <div
              key={m.label}
              className={`rounded-xl border p-3.5 transition-all duration-200 ${m.bg}`}
            >
              <p className="text-xs font-medium text-[var(--muted-foreground)]">{m.label}</p>
              <p className={`mt-1 text-2xl font-bold tracking-tight ${m.tone}`}>{m.value}</p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{m.description}</p>
            </div>
          ))}
        </div>

        {/* Protected Attributes Avoidance Table */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] flex items-center gap-1.5">
              <EyeOff className="h-3.5 w-3.5 text-[var(--primary)]" /> Excluded Identity Attributes
            </h4>
            <span className="text-[11px] text-[var(--muted-foreground)]">Enforced at Pre-Processing Layer</span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {maskedAttributes.map((attr) => (
              <div
                key={attr.label}
                className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[var(--foreground)]">{attr.label}</span>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> {attr.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Legal / Ethical Governance Disclaimer */}
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-xs">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-400">
                Ethical Hiring & Human-in-the-Loop Governance Notice
              </p>
              <p className="text-[var(--muted-foreground)] leading-relaxed">
                FairHire AI assists screening using merit signals, skill extraction, and verified proof-of-work. The system <strong>never automatically hires or rejects candidates</strong>. Final shortlisting, interview invitations, and hiring offers remain solely the responsibility of authorized human recruiters.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
