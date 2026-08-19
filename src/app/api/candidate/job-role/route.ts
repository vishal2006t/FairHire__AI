import type { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { userRepository } from "@/db/repositories/user.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { connectMongo } from "@/db/mongo/connection";
import {
  analyzeRoleRequirements,
  getJobRolesForDepartment,
} from "@/services/job-roles/department-roles";

export const dynamic = "force-dynamic";

const roleSchema = z.object({
  jobRole: z.string().trim().min(1, "Please specify a job role").max(120, "Role name is too long"),
});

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
    const academicStage = (latest as any)?.academicStage ?? "2nd_year";
    const candidateSkills = latest?.skills ?? profile?.skills ?? [];

    const targetJobRole =
      (profile as any)?.targetJobRole ??
      profile?.professionalTitle ??
      roadmap?.targetRole ??
      null;

    const availableRoles = getJobRolesForDepartment(department);

    const roleAnalysis = targetJobRole
      ? analyzeRoleRequirements({
          candidateSkills,
          department,
          selectedJobRole: targetJobRole,
          academicStage,
        })
      : null;

    return success(
      {
        targetJobRole,
        department,
        availableRoles,
        roleAnalysis,
      },
      "Job role loaded"
    );
  } catch (error) {
    return handleApiError(error, "candidate.job-role.get");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    await connectMongo();

    const body = roleSchema.parse(await request.json());
    const role = body.jobRole.trim();

    // 1. Persist to candidate profile
    const profile = await userRepository.upsertProfile(session.sub, {
      professionalTitle: role,
      ...({ targetJobRole: role } as any),
    });

    // 2. Sync to active career roadmap if exists
    try {
      await CareerRoadmap.findOneAndUpdate(
        { candidateId: session.sub, isDeleted: false },
        { targetRole: role }
      );
    } catch {
      // Ignore if roadmap not yet created
    }

    // 3. Compute dynamic role analysis
    const analyses = await analysisRepository.listForCandidate(session.sub, 1);
    const latest = analyses[0] ?? null;
    const department = latest?.department ?? (profile as any)?.department ?? "CSE";
    const academicStage = (latest as any)?.academicStage ?? "2nd_year";
    const candidateSkills = latest?.skills ?? profile?.skills ?? [];

    const roleAnalysis = analyzeRoleRequirements({
      candidateSkills,
      department,
      selectedJobRole: role,
      academicStage,
    });

    return success(
      {
        targetJobRole: role,
        department,
        roleAnalysis,
      },
      "Target job role updated"
    );
  } catch (error) {
    return handleApiError(error, "candidate.job-role.post");
  }
}
