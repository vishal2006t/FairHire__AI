import type { NextRequest } from "next/server";
import { z } from "zod";
import { generateCareerRoadmap } from "@/services/career-roadmap";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

const schema = z.object({
  targetRole: z.string().min(2).max(140).optional(),
  department: z.string().max(80).optional(),
  academicStage: z.string().max(40).optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    await connectMongo();

    const [profile, analysis, existingRoadmap] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.latestForCandidate(session.sub),
      CareerRoadmap.findOne({ candidateId: session.sub, isDeleted: false }).lean().exec(),
    ]);

    const targetRole =
      existingRoadmap?.targetRole ||
      analysis?.degree ||
      profile?.education?.[0]?.degree ||
      "Software Engineer";
    const stage = analysis ? undefined : undefined;

    const roadmap = await generateCareerRoadmap(
      session.sub,
      targetRole,
      analysis?.missingSkills ?? [],
      stage
    );

    return success({ roadmap }, "Student career roadmap loaded");
  } catch (error) {
    return handleApiError(error, "career.roadmap.get");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    await connectMongo();

    const body = schema.parse(await request.json().catch(() => ({})));
    const [profile, analysis] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.latestForCandidate(session.sub),
    ]);

    const targetRole =
      body.targetRole ||
      analysis?.degree ||
      profile?.education?.[0]?.degree ||
      "Software Engineer";
    const roadmap = await generateCareerRoadmap(
      session.sub,
      targetRole,
      analysis?.missingSkills ?? [],
      body.academicStage
    );

    // Persist or update the primary roadmap in MongoDB
    const existing = await CareerRoadmap.findOne({ candidateId: session.sub, isDeleted: false }).exec();
    if (existing) {
      existing.targetRole = roadmap.targetRole;
      existing.steps = roadmap.steps;
      existing.progress = roadmap.progress;
      await existing.save();
    } else {
      await CareerRoadmap.create([
        {
          candidateId: session.sub,
          targetRole: roadmap.targetRole,
          steps: roadmap.steps,
          progress: roadmap.progress,
        },
      ]);
    }

    return success({ roadmap }, "Personalized student roadmap generated");
  } catch (error) {
    return handleApiError(error, "career.roadmap.post");
  }
}
