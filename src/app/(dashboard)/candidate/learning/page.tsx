import { redirect } from "next/navigation";
import { connectMongo } from "@/db/mongo/connection";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { authService } from "@/services/auth/auth.service";
import { getRecommendedCourses } from "@/constants/learning-data";
import { LearningPortalView } from "@/features/learning/components/learning-portal-view";

export const dynamic = "force-dynamic";

export default async function CandidateLearningPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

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

  return (
    <LearningPortalView
      studentName={session.name}
      department={department}
      targetRole={targetRole}
      skillGaps={skillGaps}
      fairhireScore={latest?.fairhireScore ?? 53}
      jobReadiness={latest?.jobReadiness ?? 47}
      recommended={recommended}
      allCourses={allCourses}
      freeCourses={freeCourses}
      premiumCourses={premiumCourses}
    />
  );
}
