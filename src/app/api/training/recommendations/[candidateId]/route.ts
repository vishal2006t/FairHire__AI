import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { recommendTrainingCourse } from "@/services/training";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { TrainingRecommendation } from "@/db/mongo/models/platform.model";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** GET /api/training/recommendations/[candidateId] - recommend real courses */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ candidateId: string }> }) {
  try {
    const session = await requireSession();
    const { candidateId } = await params;
    assertOwnershipOrStaff(session, candidateId);
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();

    const analysis = await analysisRepository.latestForCandidate(candidateId);
    const skillGap = analysis?.missingSkills ?? [];

    const recommendation = await recommendTrainingCourse(candidateId, skillGap);

    // Persist the recommendation so the chat/voice assistant has real access to it.
    // Status is only set on insert so a previously COMPLETED recommendation is
    // never accidentally reset back to NOT_STARTED by a later read.
    if (recommendation && recommendation.courseId) {
      await TrainingRecommendation.findOneAndUpdate(
        { candidateId, courseId: recommendation.courseId, isDeleted: false },
        {
          $set: {
            courseName: recommendation.courseName,
            matchedSkills: recommendation.matchedSkills,
            skillsCovered: recommendation.skillsCovered,
            matchScore: recommendation.matchScore,
            reason: recommendation.reason,
          },
          $setOnInsert: { candidateId, courseId: recommendation.courseId, status: "NOT_STARTED" },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).exec();
    }

    return success(recommendation, "Training recommendation generated from real courses");
  } catch (error) {
    return handleApiError(error, "training.recommendations");
  }
}