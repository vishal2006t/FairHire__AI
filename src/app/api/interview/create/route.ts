import type { NextRequest } from "next/server";
import { createInterviewSchema } from "@/features/interview/validation/interview.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { interviewService } from "@/services/interview/interview.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = createInterviewSchema.parse(await request.json());
    const interview = await interviewService.create(session, body);
    return success(interview, "Interview generated", 201);
  } catch (error) {
    return handleApiError(error, "interview.create");
  }
}

export async function GET() {
  try {
    const session = await requireSession();
    const interviews = await interviewService.listForCandidate(session.sub);
    return success(interviews, "Interviews loaded");
  } catch (error) {
    return handleApiError(error, "interview.list");
  }
}
