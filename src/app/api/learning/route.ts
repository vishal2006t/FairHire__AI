import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { userRepository } from "@/db/repositories/user.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { connectMongo } from "@/db/mongo/connection";
import { getRecommendedCourses, LEARNING_COURSES } from "@/constants/learning-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    await connectMongo();

    const [profile, analyses, roadmap] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.listForCandidate(session.sub, 1),
      CareerRoadmap.findOne({ candidateId: session.sub, isDeleted: false }).lean().exec(),
    ]);

    const latest = analyses[0] ?? null;
    const department = latest?.department ?? (profile as any)?.department ?? "CSE";
    const targetRole =
      (profile as any)?.targetJobRole ??
      profile?.professionalTitle ??
      roadmap?.targetRole ??
      "Frontend Developer";

    const candidateSkills = latest?.skills ?? profile?.skills ?? [];
    const skillGaps = latest?.missingSkills ?? [];

    const { recommended, allCourses, freeCourses, premiumCourses } =
      getRecommendedCourses({
        candidateSkills,
        department,
        targetRole,
        skillGaps,
      });

    return success(
      {
        studentName: session.name,
        department,
        targetRole,
        skillGaps,
        fairhireScore: latest?.fairhireScore ?? 0,
        jobReadiness: latest?.jobReadiness ?? 47,
        recommended,
        allCourses,
        freeCourses,
        premiumCourses,
      },
      "Learning portal data loaded"
    );
  } catch (error) {
    return handleApiError(error, "learning.get");
  }
}
