import type { NextRequest } from "next/server";
import { z } from "zod";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { LEARNING_COURSES } from "@/constants/learning-data";
import { learningService } from "@/services/learning/learning.service";

export const dynamic = "force-dynamic";

const trainerSchema = z.object({
  courseId: z.string(),
  questionId: z.string(),
  answer: z.string().trim().min(1, "Please provide an answer"),
});

export async function POST(request: NextRequest) {
  try {
    await requireSession();
    const body = trainerSchema.parse(await request.json());

    const course = learningService.getCourseById(body.courseId);
    if (!course) {
      return failure("Course not found", "NOT_FOUND", 404);
    }

    const question = course.trainerQuestions.find((q) => q.id === body.questionId);
    if (!question) {
      return failure("Question not found in this course", "NOT_FOUND", 404);
    }

    const evaluation = learningService.evaluateTrainerAnswer({
      question,
      candidateAnswer: body.answer,
    });

    return success(
      {
        questionId: question.id,
        evaluation,
      },
      "Answer evaluated"
    );
  } catch (error) {
    return handleApiError(error, "learning.trainer.evaluate");
  }
}
