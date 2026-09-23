import type { NextRequest } from "next/server";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { learningService } from "@/services/learning/learning.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSession();
    const { id } = await params;

    const course = learningService.getCourseById(id);
    if (!course) {
      return failure("Learning course not found", "NOT_FOUND", 404);
    }

    return success(course, "Course loaded");
  } catch (error) {
    return handleApiError(error, "learning.course.get");
  }
}
