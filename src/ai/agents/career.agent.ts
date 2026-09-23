import { careerPlanPrompt } from "@/ai/prompts";
import { careerPlanSchema, type CareerPlanResult } from "@/ai/schemas";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { openRouterService } from "@/services/ai/openrouter.service";
import { clamp } from "@/lib/utils";

const CORE_TRACK: Record<string, string[]> = {
  frontend: ["typescript", "react", "next.js", "testing library", "accessibility", "performance profiling"],
  backend: ["node.js", "postgresql", "redis", "system design", "docker", "observability"],
  fullstack: ["typescript", "react", "node.js", "postgresql", "docker", "ci/cd", "system design"],
  data: ["python", "pandas", "sql", "machine learning", "airflow", "spark"],
  devops: ["linux", "docker", "kubernetes", "terraform", "ci/cd", "monitoring"],
};

function trackFor(role: string): string[] {
  const normalized = role.toLowerCase();
  if (normalized.includes("front")) return CORE_TRACK.frontend!;
  if (normalized.includes("back")) return CORE_TRACK.backend!;
  if (normalized.includes("data") || normalized.includes("ml") || normalized.includes("ai")) return CORE_TRACK.data!;
  if (normalized.includes("devops") || normalized.includes("sre") || normalized.includes("cloud")) return CORE_TRACK.devops!;
  return CORE_TRACK.fullstack!;
}

/** CareerAgent - builds an actionable, skills-only growth plan. */
export async function runCareerAgent(input: {
  targetRole: string;
  skills: string[];
  analysisSummary: string;
  userId?: string | null;
}): Promise<AgentResult<CareerPlanResult>> {
  return runAgent<CareerPlanResult>({
    agentName: "CareerAgent",
    userId: input.userId,
    inputSummary: `role=${input.targetRole} skills=${input.skills.length}`,
    remote: async () => {
      const prompt = careerPlanPrompt(input);
      const { data, model, tokensUsed } = await openRouterService.completeJson(
        [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        careerPlanSchema,
        { temperature: 0.4 },
      );
      return { data, model, tokensUsed };
    },
    fallback: () => {
      const owned = new Set(input.skills.map((s) => s.toLowerCase()));
      const track = trackFor(input.targetRole);
      const skillGaps = track.filter((skill) => !owned.has(skill));
      const readinessScore = clamp(((track.length - skillGaps.length) / track.length) * 100);
      return {
        targetRole: input.targetRole,
        readinessScore: Math.round(readinessScore),
        skillGaps,
        roadmap: [
          { phase: "Phase 1 - Close core gaps", focus: skillGaps.slice(0, 2).join(", ") || "Deepen fundamentals: data structures, complexity analysis, testing", durationWeeks: 4 },
          { phase: "Phase 2 - Ship proof of work", focus: `Build and deploy a production-grade ${input.targetRole} project with CI/CD, tests and monitoring`, durationWeeks: 6 },
          { phase: "Phase 3 - Interview readiness", focus: "60 curated DSA problems, 6 system design walkthroughs, 6 STAR stories", durationWeeks: 4 },
        ],
        projectIdeas: [
          `Production ${input.targetRole} service with auth, rate limiting and observability`,
          "Realtime analytics dashboard backed by a queue and worker pipeline",
          "Open-source CLI or library solving a problem you personally have",
        ],
        resources: ["Official framework documentation", "System Design Primer", "LeetCode topic-wise practice", "Refactoring UI for interface polish"],
        summary: `Readiness for ${input.targetRole} is ${Math.round(readinessScore)}%. ${skillGaps.length ? `Prioritise ${skillGaps.slice(0, 3).join(", ")}.` : "Core stack is covered - focus on depth, scale and shipping evidence."}`,
      };
    },
    summarize: (data) => `readiness=${data.readinessScore} gaps=${data.skillGaps.length}`,
  });
}
