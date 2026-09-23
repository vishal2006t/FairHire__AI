import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { completeTraining, updateTrainingRecommendationStatus } from "@/services/training";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** POST /api/training/[courseId]/complete - mark training complete and update candidate */
export async function POST(request: NextRequest, { params }: { params: Promise<{ courseId: string }> }) {
  try {
    const session = await requireSession();
    const { courseId } = await params;
    const body = (await request.json().catch(() => ({}))) as { candidateId?: string };
    const candidateId = body.candidateId ?? session.sub;
    assertOwnershipOrStaff(session, candidateId);

    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();

    // Run the training completion flow (skills, roadmap, readiness, assessment).
    const result = await completeTraining(candidateId, courseId);

    // Mark the recommendation as COMPLETED.
    await updateTrainingRecommendationStatus(candidateId, courseId, "COMPLETED");

    return success(
      { ...result, completed: true },
      "Training completed, candidate profile updated",
    );
  } catch (error) {
    return handleApiError(error, "training.complete");
  }
}