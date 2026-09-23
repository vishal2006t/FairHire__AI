import type { NextRequest } from "next/server";
import { z } from "zod";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { learningService } from "@/services/learning/learning.service";

export const dynamic = "force-dynamic";

const unlockSchema = z.object({
  cardNumber: z.string().optional(),
  name: z.string().optional(),
  expiry: z.string().optional(),
  cvv: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const course = learningService.getCourseById(id);
    if (!course) {
      return failure("Course not found", "NOT_FOUND", 404);
    }

    unlockSchema.parse(await request.json().catch(() => ({})));

    return success(
      {
        courseId: id,
        candidateId: session.sub,
        status: "UNLOCKED",
        unlockedAt: new Date(),
        pricePaid: course.price,
        isDemoPayment: true,
      },
      "Demo purchase completed successfully! Course is now unlocked."
    );
  } catch (error) {
    return handleApiError(error, "learning.unlock.post");
  }
}
