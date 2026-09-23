import {
  ArrowRight,
  Bot,
  BrainCircuit,
  FileSearch,
  Gauge,
  Code2,
  LineChart,
  Lock,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LandingReveal } from "@/components/layout/landing-reveal";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DASHBOARD_HOME } from "@/constants";
import { scoringConfig } from "@/config/scoring.config";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

const AGENTS = [
  { icon: FileSearch, name: "Resume Agent", description: "Parses structure, extracts evidence and scores merit signals only." },
  { icon: ScanFace, name: "Bias Agent", description: "Masks 12 classes of identity signal before any evaluation runs." },
  { icon: Target, name: "Skill Agent", description: "Maps a profile against role requirements with a 200+ skill taxonomy." },
  { icon: Bot, name: "Interview Agent", description: "Generates and grades structured technical interviews." },
  { icon: LineChart, name: "Recommendation Agent", description: "Turns signals into an explainable hire / no-hire call." },
  { icon: BrainCircuit, name: "Career Agent", description: "Builds a phased roadmap that closes real skill gaps." },
];

const PIPELINE = [
  { step: "01", title: "Upload", body: "PDF, DOCX, TXT or scanned image. OCR fallback handles image-only resumes." },
  { step: "02", title: "Anonymise", body: "Name, gender, age, address, nationality, religion and prestige markers are stripped." },
  { step: "03", title: "Evaluate", body: "Multi-agent scoring across skills, experience, projects, education and certifications." },
  { step: "04", title: "Explain", body: "Every score ships with evidence, gaps and concrete next actions." },
];

const IGNORED = ["Name", "Gender", "Age", "Religion", "Photo", "Address", "Nationality", "Caste", "Race", "Location", "College ranking"];

export default async function LandingPage() {
  const user = await authService.currentUser();
  if (user) redirect(DASHBOARD_HOME[user.role]);

  const weights = scoringConfig.resumeWeights;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="blob left-[-10%] top-[-8%] h-[420px] w-[420px] bg-[var(--primary)]" />
        <div className="blob right-[-6%] top-[6%] h-[360px] w-[360px] bg-[var(--accent)]" style={{ animationDelay: "3s" }} />
        <div className="blob bottom-[-12%] left-[35%] h-[380px] w-[380px] bg-[#a78bfa]" style={{ animationDelay: "6s" }} />
        <div className="absolute inset-0 grid-backdrop opacity-60" />
      </div>

      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--background)_78%,transparent)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold tracking-tight">FairHire</span>
          </Link>
          <nav className="ml-6 hidden items-center gap-6 text-sm text-[var(--muted-foreground)] md:flex">
            <a href="#platform" className="transition hover:text-[var(--foreground)]">Platform</a>
            <a href="#agents" className="transition hover:text-[var(--foreground)]">AI agents</a>
            <a href="#pipeline" className="transition hover:text-[var(--foreground)]">How it works</a>
            <a href="#fairness" className="transition hover:text-[var(--foreground)]">Fairness</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className="rounded-xl px-3 py-2 text-sm text-[var(--muted-foreground)] transition hover:text-[var(--foreground)]">
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] px-4 py-2 text-sm font-medium text-white shadow-[0_14px_36px_-18px_var(--ring)] transition hover:brightness-110"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
          <LandingReveal>
            <Badge tone="primary" className="mb-6">
              <Sparkles className="h-3 w-3" /> Multi-agent hiring intelligence
            </Badge>
            <h1 className="max-w-4xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
              Hire for <span className="gradient-text">proof of work</span>, not for identity.
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-[var(--muted-foreground)]">
              FairHire strips every demographic signal from a resume before scoring it, then explains each decision with
              evidence. Candidates get a growth plan. Recruiters get ranked, defensible shortlists.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] px-6 py-3 text-sm font-medium text-white shadow-[0_18px_44px_-20px_var(--ring)] transition hover:brightness-110"
              >
                Start free analysis <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-medium transition hover:bg-[var(--surface-muted)]"
              >
                Explore the platform
              </Link>
            </div>

            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Identity signal classes masked", value: "12", icon: Lock },
                { label: "Skill taxonomy entries", value: "200+", icon: Target },
                { label: "Independent AI agents", value: "8", icon: BrainCircuit },
                { label: "Scores with explanations", value: "100%", icon: Gauge },
              ].map((stat) => (
                <Card key={stat.label} glass className="gradient-border p-5">
                  <stat.icon className="mb-3 h-5 w-5 text-[var(--primary)]" />
                  <p className="text-3xl font-semibold tracking-tight">{stat.value}</p>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">{stat.label}</p>
                </Card>
              ))}
            </div>
          </LandingReveal>
        </section>

        <section id="platform" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <LandingReveal>
            <h2 className="text-3xl font-semibold tracking-tight">One platform, three perspectives</h2>
            <p className="mt-3 max-w-2xl text-[var(--muted-foreground)]">
              Every role gets a purpose-built workspace backed by the same fairness guarantees.
            </p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: Users,
                  title: "Candidates",
                  points: ["FairHire + ATS scoring with evidence", "GitHub, LeetCode and portfolio intelligence", "AI interviews and career roadmaps"],
                },
                {
                  icon: Gauge,
                  title: "Recruiters",
                  points: ["Anonymous ranked shortlists", "Skill-match explanations per candidate", "Kanban pipeline with audit trail"],
                },
                {
                  icon: ShieldCheck,
                  title: "Administrators",
                  points: ["Agent-level AI observability", "User and role governance", "Platform-wide fairness analytics"],
                },
              ].map((item) => (
                <Card key={item.title} className="p-6">
                  <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
                    {item.points.map((point) => (
                      <li key={point} className="flex gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </LandingReveal>
        </section>

        <section id="agents" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <LandingReveal>
            <h2 className="text-3xl font-semibold tracking-tight">Independent agents, one verdict</h2>
            <p className="mt-3 max-w-2xl text-[var(--muted-foreground)]">
              Each agent owns a single responsibility and is individually logged, versioned and replaceable.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {AGENTS.map((agent) => (
                <Card key={agent.name} glass className="gradient-border p-5 transition hover:-translate-y-1">
                  <agent.icon className="mb-3 h-5 w-5 text-[var(--accent)]" />
                  <h3 className="font-semibold">{agent.name}</h3>
                  <p className="mt-2 text-sm text-[var(--muted-foreground)]">{agent.description}</p>
                </Card>
              ))}
            </div>
          </LandingReveal>
        </section>

        <section id="pipeline" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <LandingReveal>
            <h2 className="text-3xl font-semibold tracking-tight">The bias-aware merit pipeline</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-4">
              {PIPELINE.map((item) => (
                <Card key={item.step} className="relative overflow-hidden p-6">
                  <span className="absolute -right-3 -top-5 text-6xl font-bold text-[color-mix(in_oklab,var(--foreground)_6%,transparent)]">
                    {item.step}
                  </span>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-[var(--muted-foreground)]">{item.body}</p>
                </Card>
              ))}
            </div>
          </LandingReveal>
        </section>

        <section id="fairness" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <LandingReveal>
            <Card glass className="gradient-border grid gap-8 p-8 lg:grid-cols-2">
              <div>
                <Badge tone="danger" className="mb-4">Never evaluated</Badge>
                <div className="flex flex-wrap gap-2">
                  {IGNORED.map((item) => (
                    <span key={item} className="rounded-full border border-dashed border-[var(--border)] px-3 py-1 text-xs text-[var(--muted-foreground)] line-through">
                      {item}
                    </span>
                  ))}
                </div>
                <p className="mt-5 text-sm text-[var(--muted-foreground)]">
                  Masking happens before the evaluation engine is invoked, so no model - local or remote - ever receives
                  identity data. The removed signals are reported back to the candidate as resume hygiene feedback only.
                </p>
              </div>
              <div>
                <Badge tone="success" className="mb-4">Score composition</Badge>
                <div className="space-y-3">
                  {[
                    { label: "Skills", value: weights.technicalSkills },
                    { label: "Experience", value: weights.internshipExperience },
                    { label: "Projects", value: weights.projects },
                    { label: "Education relevance", value: weights.education },
                    { label: "Certifications", value: weights.certifications },
                  ].map((row) => (
                    <div key={row.label}>
                      <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                        <span>{row.label}</span>
                        <span className="tabular-nums">{Math.round(row.value * 100)}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]" style={{ width: `${row.value * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </LandingReveal>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <LandingReveal>
            <Card className="gradient-border flex flex-col items-center gap-4 p-12 text-center">
              <h2 className="text-3xl font-semibold tracking-tight">Ready to hire on merit?</h2>
              <p className="max-w-xl text-[var(--muted-foreground)]">
                Create an account, upload a resume and get an explainable FairHire score in seconds.
              </p>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] px-6 py-3 text-sm font-medium text-white transition hover:brightness-110"
              >
                Create your account <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </LandingReveal>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-[var(--muted-foreground)] sm:px-6">
          <p>© {new Date().getFullYear()} FairHire · AI powered fair recruitment</p>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1"><Code2 className="h-4 w-4" /> Proof-of-work first</span>
            <span className="inline-flex items-center gap-1"><Lock className="h-4 w-4" /> Privacy by design</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
