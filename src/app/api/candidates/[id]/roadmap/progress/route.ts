import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { calculateRoadmapProgress, updateRoadmapStepStatus } from "@/services/career-roadmap";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** PATCH /api/candidates/[id]/roadmap/progress - update a step's status */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();
    const body = (await request.json().catch(() => ({}))) as {
      stepId?: string;
      status?: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    };
    if (!body.stepId || !body.status) {
      return success({ updated: false }, "stepId and status are required", 400);
    }
    const roadmap = await CareerRoadmap.findOne({ candidateId: id, isDeleted: false }).exec();
    if (!roadmap) {
      return handleError("No roadmap found for this candidate.", "candidates.roadmap.progress");
    }
    roadmap.steps = updateRoadmapStepStatus(roadmap.steps, body.stepId, body.status);
    roadmap.progress = calculateRoadmapProgress(roadmap.steps);
    await roadmap.save();
    return success(
      { progress: roadmap.progress, steps: roadmap.steps, updated: true },
      "Roadmap progress updated",
    );
  } catch (error) {
    return handleApiError(error, "candidates.roadmap.progress");
  }
}

function handleError(message: string, context: string): ReturnType<typeof handleApiError> {
  return handleApiError({ message } as Error, context);
}