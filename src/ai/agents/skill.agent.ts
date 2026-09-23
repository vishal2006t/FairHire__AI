import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { extractSkills } from "@/services/ai/deterministic/resume-engine";

export interface SkillMatchResult {
  skills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  coverage: number;
}

/** SkillAgent - deterministic taxonomy matching between a profile and a role. */
export async function runSkillAgent(input: {
  text: string;
  requiredSkills: string[];
  userId?: string | null;
}): Promise<AgentResult<SkillMatchResult>> {
  return runAgent<SkillMatchResult>({
    agentName: "SkillAgent",
    userId: input.userId,
    inputSummary: `required=${input.requiredSkills.length}`,
    fallback: () => {
      const required = input.requiredSkills.map((s) => s.toLowerCase().trim()).filter(Boolean);
      const skills = extractSkills(input.text, required);
      const matchedSkills = required.filter((skill) => skills.includes(skill));
      const missingSkills = required.filter((skill) => !skills.includes(skill));
      const coverage = required.length ? Math.round((matchedSkills.length / required.length) * 100) : Math.min(100, skills.length * 5);
      return { skills, matchedSkills, missingSkills, coverage };
    },
    summarize: (data) => `matched=${data.matchedSkills.length} missing=${data.missingSkills.length}`,
  });
}
