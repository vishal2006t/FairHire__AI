import type { NextRequest } from "next/server";
import { z } from "zod";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { learningService } from "@/services/learning/learning.service";

export const dynamic = "force-dynamic";

const submissionSchema = z.object({
  githubUrl: z.string().trim().min(5, "Please provide a valid GitHub repository URL"),
  demoUrl: z.string().trim().optional(),
  description: z.string().trim().min(10, "Please provide a brief description of your implementation"),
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

    const body = submissionSchema.parse(await request.json());

    const evaluation = learningService.evaluateAssignmentSubmission({
      assignment: course.assignment,
      githubUrl: body.githubUrl,
      demoUrl: body.demoUrl,
      description: body.description,
    });

    return success(
      {
        courseId: id,
        assignmentId: course.assignment.id,
        candidateId: session.sub,
        submission: {
          githubUrl: body.githubUrl,
          demoUrl: body.demoUrl ?? null,
          description: body.description,
        },
        evaluation,
      },
      "Assignment evaluated successfully"
    );
  } catch (error) {
    return handleApiError(error, "learning.assignment.post");
  }
}
