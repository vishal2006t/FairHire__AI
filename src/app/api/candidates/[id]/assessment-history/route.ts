import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { AssessmentHistory } from "@/db/mongo/models/platform.model";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** GET /api/candidates/[id]/assessment-history - previous assessment scores */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();
    const history = await AssessmentHistory.find({ candidateId: id, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();
    const items = history.map((entry) => ({
      assessmentId: entry._id.toString(),
      score: entry.score,
      rating: entry.rating,
      improvement: entry.scoreDelta ?? null,
      date: entry.createdAt,
    }));
    return success(items, "Assessment history loaded");
  } catch (error) {
    return handleApiError(error, "candidates.assessment-history");
  }
}