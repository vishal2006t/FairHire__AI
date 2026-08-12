import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { DigitalProfileWorkspace, type DigitalProfileView } from "@/features/digital-profile/components/digital-profile-workspace";
import { ProfileForm } from "@/features/authentication/components/profile-form";
import { userRepository } from "@/db/repositories/user.repository";
import { authService } from "@/services/auth/auth.service";
import { digitalProfileService } from "@/services/profile/digital-profile.service";
import { toStringArray } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CandidateProfilePage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const [profile, digital] = await Promise.all([
    userRepository.findProfile(session.sub),
    digitalProfileService.summary(session.sub),
  ]);

  const profiles: DigitalProfileView[] = digital.profiles.map((row) => {
    const analysis = (row.analysis ?? {}) as { strengths?: unknown; improvements?: unknown };
    return {
      provider: row.provider,
      handle: row.handle,
      score: row.score,
      explanation: row.explanation,
      strengths: toStringArray(analysis.strengths),
      improvements: toStringArray(analysis.improvements),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  return (
    <div className="space-y-8">
      <div>
        <SectionHeading title="Professional profile" description="Only professional attributes are stored and evaluated." />
        <ProfileForm
          initial={{
            name: session.name,
            professionalTitle: profile?.professionalTitle ?? "",
            summary: profile?.summary ?? "",
            skills: profile?.skills ?? [],
            experienceYears: profile?.experienceYears ?? 0,
          }}
        />
      </div>

      <div>
        <SectionHeading title="Digital profile intelligence" description="Verified proof of work from the platforms you choose to connect." />
        <DigitalProfileWorkspace
          profiles={profiles}
          score={{
            resumeScore: digital.resumeScore,
            githubScore: digital.githubScore,
            leetcodeScore: digital.leetcodeScore,
            linkedinScore: digital.linkedinScore,
            portfolioScore: digital.portfolioScore,
            totalScore: digital.totalScore,
            weights: { ...digital.weights },
          }}
        />
      </div>
    </div>
  );
}
