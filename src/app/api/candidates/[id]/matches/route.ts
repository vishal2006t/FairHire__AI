import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { jobRepository } from "@/db/repositories/job.repository";

export const dynamic = "force-dynamic";

/** GET /api/candidates/[id]/matches - published jobs matched against real skills */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);

    const analysis = await analysisRepository.latestForCandidate(id);
    if (!analysis) {
      return success({ items: [], message: "Resume analysis is not available yet." }, "No analysis yet");
    }

    const owned = new Set([...analysis.skills, ...analysis.matchedSkills].map((s) => s.toLowerCase()));
    const { items } = await jobRepository.list({ status: "PUBLISHED", limit: 50 });

    const matches = items
      .map((job) => {
        const required = job.requiredSkills.map((s) => s.toLowerCase());
        const matched = required.filter((skill) => owned.has(skill));
        const missing = required.filter((skill) => !owned.has(skill));
        if (required.length === 0) return null;
        return {
          jobId: job._id.toString(),
          title: job.title,
          matchScore: Math.round((matched.length / required.length) * 100),
          matchedSkills: matched,
          missingSkills: missing,
          experienceRequired: job.experienceRequired,
          workMode: job.workMode,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 20);

    return success({ items: matches, candidateId: id }, "Job matches loaded");
  } catch (error) {
    return handleApiError(error, "candidates.matches");
  }
}