import type { NextRequest } from "next/server";
import { answerInterviewSchema } from "@/features/interview/validation/interview.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { interviewService } from "@/services/interview/interview.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const { id } = await params;
    const body = answerInterviewSchema.parse(await request.json());
    const interview = await interviewService.submitAnswers(session, id, body.answers);
    return success(interview, "Answers evaluated");
  } catch (error) {
    return handleApiError(error, "interview.answer");
  }
}
