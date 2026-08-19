import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { generateCareerRoadmap, calculateRoadmapProgress } from "@/services/career-roadmap";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { connectMongo } from "@/db/mongo/connection";
import { analysisRepository } from "@/db/repositories/resume.repository";

export const dynamic = "force-dynamic";

/** GET /api/candidates/[id]/roadmap - return the persisted career roadmap */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();
    const roadmap = await CareerRoadmap.findOne({ candidateId: id, isDeleted: false }).lean().exec();
    return success(roadmap ?? null, roadmap ? "Roadmap loaded" : "No roadmap generated yet");
  } catch (error) {
    return handleApiError(error, "candidates.roadmap.get");
  }
}

/** POST /api/candidates/[id]/roadmap - generate and persist a roadmap */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();
    const body = (await request.json().catch(() => ({}))) as { targetRole?: string };
    const analysis = await analysisRepository.latestForCandidate(id);
    const targetRole = body.targetRole ?? analysis?.degree ?? "Software Engineer";
    const skillGap = analysis?.missingSkills ?? [];
    const generated = await generateCareerRoadmap(id, targetRole, skillGap);
    const existing = await CareerRoadmap.findOne({ candidateId: id, isDeleted: false }).exec();
    if (existing) {
      existing.targetRole = generated.targetRole;
      existing.steps = generated.steps;
      existing.progress = calculateRoadmapProgress(generated.steps);
      await existing.save();
      return success(existing.toObject(), "Roadmap updated");
    }
    const [created] = await CareerRoadmap.create([
      {
        candidateId: id,
        targetRole: generated.targetRole,
        steps: generated.steps,
        progress: 0,
      },
    ]);
    return success(created.toObject(), "Roadmap generated successfully");
  } catch (error) {
    return handleApiError(error, "candidates.roadmap.create");
  }
}