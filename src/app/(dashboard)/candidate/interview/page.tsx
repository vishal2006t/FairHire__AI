import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { InterviewWorkspace } from "@/features/interview/components/interview-workspace";
import { authService } from "@/services/auth/auth.service";
import { interviewService } from "@/services/interview/interview.service";

export const dynamic = "force-dynamic";

export default async function InterviewPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const interviews = await interviewService.listForCandidate(session.sub);

  return (
    <div>
      <SectionHeading title="AI interview studio" description="Structured technical interviews with instant, evidence-based feedback." />
      <InterviewWorkspace
        initialInterviews={interviews.map((interview) => ({
          id: interview.id,
          role: interview.role,
          status: interview.status,
          questions: interview.questions,
          answers: interview.answers,
          overallScore: interview.overallScore,
          recommendation: interview.recommendation,
          feedback: interview.feedback,
        }))}
      />
    </div>
  );
}
