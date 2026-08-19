import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { runReassessment } from "@/services/training";
import { AssessmentHistory } from "@/db/mongo/models/platform.model";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** POST /api/candidates/[id]/reassess - run a reassessment and persist the new score */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);

    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();

    const result = await runReassessment(id);

    // Persist the new assessment snapshot (historical results are never overwritten)
    const [created] = await AssessmentHistory.create([
      {
        candidateId: id,
        score: result.scoreAfter,
        rating: result.scoreAfter >= 85 ? "Excellent" : result.scoreAfter >= 70 ? "Good" : result.scoreAfter >= 50 ? "Needs Improvement" : "Weak",
        skillGap: result.skillGapAfter,
        recommendation: result.scoreAfter >= 70 ? "Hire" : "Needs Improvement",
        previousScore: result.scoreBefore,
        scoreDelta: result.scoreAfter - result.scoreBefore,
        notes: `Reassessment after training. Score went from ${result.scoreBefore} to ${result.scoreAfter}.`,
      },
    ]);

    return success(
      {
        ...result,
        assessmentId: created._id.toString(),
      },
      "Reassessment complete",
    );
  } catch (error) {
    return handleApiError(error, "candidates.reassess");
  }
}