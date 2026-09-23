import { TrainingRecommendation, TrainingRecommendationDocument, TrainingRecommendationStatusType, TrainingCourse, AssessmentHistory } from "@/db/mongo/models/platform.model";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { userRepository } from "@/db/repositories/user.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { jobRepository } from "@/db/repositories/job.repository";
import { calculateRoadmapProgress } from "@/services/career-roadmap";
import { connectMongo } from "@/db/mongo/connection";

/** Extract skills text from candidate profile for matching */
function extractSkillsText(skills: string[]): string {
  return skills.join(" ").toLowerCase();
}

/** Calculate skill overlap between candidate skills and course skills */
function calculateMatch(candidateSkills: string[], courseSkills: string[]): {
  matchedSkills: string[];
  skillsCovered: string[];
  matchScore: number;
} {
  const candidateSet = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const courseSet = new Set(courseSkills.map((s) => s.toLowerCase()));

  const matchedSkills = [...courseSet].filter((skill) => candidateSet.has(skill));
  const skillsCovered = [...new Set([...matchedSkills, ...[...courseSet].filter((s) => !matchedSkills.includes(s))])];

  const totalCourseSkills = courseSet.size;
  const matchedCount = matchedSkills.length;
  const matchScore = totalCourseSkills > 0 ? Math.round((matchedCount / totalCourseSkills) * 100) : 0;

  return { matchedSkills, skillsCovered, matchScore };
}

/** Recommend a training course based on skill gap */
export async function recommendTrainingCourse(
  candidateId: string,
  skillGap: string[]
): Promise<{
  courseId: string;
  courseName: string;
  matchedSkills: string[];
  skillsCovered: string[];
  matchScore: number;
  reason: string;
} | null> {
  // Ensure MongoDB (Mongoose) connection is established before any model queries
  await connectMongo();

  // Find the candidate's real profile skills (candidate_profiles collection) plus
  // their resume analysis skills - both are actual database data.
  const [profile, analysis] = await Promise.all([
    userRepository.findProfile(candidateId),
    analysisRepository.latestForCandidate(candidateId),
  ]);
  const candidateSkills = [...new Set([...(profile?.skills ?? []), ...(analysis?.skills ?? [])])];

  // Query training courses from MongoDB - only ACTIVE courses
  const courses = await TrainingCourse.find({ status: "ACTIVE" }).lean().exec();

  if (courses.length === 0) {
    return {
      courseId: "",
      courseName: "No training courses available",
      matchedSkills: [],
      skillsCovered: [],
      matchScore: 0,
      reason: "No active training courses found in the database.",
    };
  }

  // Calculate match score for each course and find the best match
  let bestCourse = {
    courseId: "",
    courseName: "",
    matchedSkills: [] as string[],
    skillsCovered: [] as string[],
    matchScore: 0,
    reason: "",
  };

  for (const course of courses) {
    const courseSkillSet = new Set((course.skillsCovered || []).map((s: string) => s.toLowerCase()));
    const candidateSet = new Set(candidateSkills.map((s: string) => s.toLowerCase()));

    const matched = [...courseSkillSet].filter((skill) => candidateSet.has(skill));

    // Score based on skill overlap + gap coverage
    const gapMatched = matched.filter((skill) => skillGap.includes(skill) || skillGap.some((g) => g.toLowerCase() === skill));

    const overlapScore = courseSkillSet.size > 0 ? Math.round((matched.length / courseSkillSet.size) * 100) : 0;
    const gapCoverage = skillGap.length > 0 ? Math.round((gapMatched.length / skillGap.length) * 100) : 0;

    const totalScore = Math.round((overlapScore * 0.6) + (gapCoverage * 0.4));

    if (totalScore > bestCourse.matchScore) {
      bestCourse = {
        courseId: course._id?.toString() || "",
        courseName: course.name || course.title || "",
        matchedSkills: matched,
        skillsCovered: [...courseSkillSet],
        matchScore: totalScore,
        reason: `Course covers ${totalScore}% of required skills with ${gapMatched.length} gap skills addressed.`,
      };
    }
  }

  // Minimum match score threshold - only recommend if at least 30% match
  if (bestCourse.matchScore < 30) {
    return {
      courseId: "",
      courseName: "No suitable training course found",
      matchedSkills: [],
      skillsCovered: [],
      matchScore: 0,
      reason: "No existing courses match the skill gap above the 30% threshold.",
    };
  }

  return {
    courseId: bestCourse.courseId,
    courseName: bestCourse.courseName,
    matchedSkills: bestCourse.matchedSkills,
    skillsCovered: bestCourse.skillsCovered,
    matchScore: bestCourse.matchScore,
    reason: bestCourse.reason,
  };
}

/** Update training recommendation status */
export async function updateTrainingRecommendationStatus(
  candidateId: string,
  courseId: string,
  status: TrainingRecommendationStatusType
): Promise<TrainingRecommendationDocument | null> {
    // Ensure MongoDB (Mongoose) connection is established before any model queries
  await connectMongo();

  const existing = await TrainingRecommendation.findOneAndUpdate(
    { candidateId, courseId },
    { $set: { status, updatedAt: new Date() } },
    { new: true, upsert: true }
  ).lean().exec();

  return existing || null;
}

/** Handle training completion flow (deterministic, driven only by real database data). */
export async function completeTraining(
  candidateId: string,
  courseId: string
): Promise<{
  updatedSkills: string[];
  newSkillGap: string[];
  newRoadmapProgress: number;
  newJobReadiness: number;
  assessmentHistoryEntry: {
    assessmentId: string;
    scoreBefore: number;
    scoreAfter: number;
    completedAt: Date;
    trainingCourse: string;
  };
}> {
    // Ensure MongoDB (Mongoose) connection is established before any model queries
  await connectMongo();

  // Find the current training recommendation and get its status
  const trainingRec = await TrainingRecommendation.findOne({ candidateId, courseId })
    .lean<TrainingRecommendationDocument>()
    .exec();

  if (!trainingRec) {
    throw new Error("Training recommendation not found.");
  }

  // Get the latest resume analysis (real scores / skill gaps).
  const analysis = await analysisRepository.latestForCandidate(candidateId);
  const scoreBefore = analysis?.fairhireScore ?? 0;
  const previousGaps = [...(analysis?.missingSkills ?? [])];

  // Get the real candidate profile skills (candidate_profiles collection).
  const profile = await userRepository.findProfile(candidateId);
  const previousSkills = [...(profile?.skills ?? [])];

  // Get the completed course to get its real skillsCovered.
  const completedCourse = await TrainingCourse.findById(courseId).lean().exec();
  if (!completedCourse) {
    throw new Error("Training course not found.");
  }

  // Persist the updated skill set on the real candidate profile.
  const courseSkills = completedCourse.skillsCovered || [];
  const updatedSkills = [...new Set([...previousSkills, ...courseSkills])];
  await userRepository.upsertProfile(candidateId, { skills: updatedSkills });

  const owned = new Set(updatedSkills.map((s) => s.toLowerCase()));

  // Recalculate the skill gap deterministically: previous gaps still not covered.
  const newSkillGap = previousGaps.filter((skill) => !owned.has(skill.toLowerCase()));

  // Recalculate job readiness deterministically from REAL published jobs.
  let totalMatch = 0;
  let jobCount = 0;
  try {
    const { items: openJobs } = await jobRepository.list({ status: "PUBLISHED", limit: 50 });
    for (const job of openJobs) {
      const required = job.requiredSkills.map((s) => s.toLowerCase()).filter(Boolean);
      if (required.length === 0) continue;
      const matched = required.filter((skill) => owned.has(skill));
      totalMatch += Math.round((matched.length / required.length) * 100);
      jobCount += 1;
    }
  } catch {
    // Job matching is best-effort; fall back to the previous analysis readiness.
  }
  const newJobReadiness = jobCount > 0 ? Math.round(totalMatch / jobCount) : Number(analysis?.jobReadiness ?? 0);

  // Update the persisted roadmap: complete steps whose skills are all now owned.
  let newRoadmapProgress = 0;
  try {
    const roadmap = await CareerRoadmap.findOne({ candidateId, isDeleted: false }).exec();
    if (roadmap) {
      let changed = false;
      for (const step of roadmap.steps) {
        if (step.status !== "COMPLETED" && step.skills.length > 0 && step.skills.every((skill) => owned.has(skill.toLowerCase()))) {
          step.status = "COMPLETED";
          changed = true;
        }
      }
      if (changed) {
        roadmap.progress = calculateRoadmapProgress(roadmap.steps);
        await roadmap.save();
      }
      newRoadmapProgress = roadmap.progress;
    }
  } catch {
    // Roadmap progress update is best-effort.
  }

  // Deterministic merit-only score improvement: each previously-missing skill
  // that is now covered advances the score a fixed, small amount (capped at 100).
  const newlyCovered = previousGaps.filter((skill) => owned.has(skill.toLowerCase())).length;
  const scoreAfter = Math.min(100, scoreBefore + newlyCovered * 3);

  // Persist a NEW assessment snapshot - historical results are never overwritten.
  await AssessmentHistory.create([
    {
      candidateId,
      score: scoreAfter,
      rating: scoreAfter >= 85 ? "Excellent" : scoreAfter >= 70 ? "Good" : "Needs Improvement",
      skillGap: newSkillGap,
      recommendation: scoreAfter >= 70 ? "Hire" : "Needs Improvement",
      notes: `Training course "${completedCourse.name || completedCourse.title || courseId}" completed. Acquired ${courseSkills.length} skill(s).`,
      previousScore: scoreBefore,
      scoreDelta: scoreAfter - scoreBefore,
    },
  ]);

  const assessmentHistoryEntry = {
    assessmentId: `assess-${Date.now()}`,
    scoreBefore,
    scoreAfter,
    completedAt: new Date(),
    trainingCourse: courseId,
  };

  return {
    updatedSkills,
    newSkillGap,
    newRoadmapProgress,
    newJobReadiness,
    assessmentHistoryEntry,
  };
}

/** Reassessment flow - compute new score after training without overwriting historical results */
export async function runReassessment(
  candidateId: string
): Promise<{
  assessmentId: string;
  scoreBefore: number;
  scoreAfter: number;
  skillGapBefore: string[];
  skillGapAfter: string[];
  roadmapImprovement: number;
  previousAssessments: Array<{
    assessmentId: string;
    score: number;
    date: Date;
  }>;
}> {
    // Ensure MongoDB (Mongoose) connection is established before any model queries
  await connectMongo();

  // Real latest resume analysis for this candidate.
  const analysis = await analysisRepository.latestForCandidate(candidateId);
  if (!analysis) {
    throw new Error("No resume analysis found for this candidate.");
  }

  // Real candidate profile skills (after any training has updated them).
  const profile = await userRepository.findProfile(candidateId);

  const scoreBefore = analysis.fairhireScore;
  const skillGapBefore = [...(analysis.missingSkills || [])];

  const currentSkills = [...new Set([...(analysis.skills ?? []), ...(profile?.skills ?? [])])];
  const owned = new Set(currentSkills.map((s) => s.toLowerCase()));

  // Recompute the skill gap deterministically from REAL published jobs.
  const requiredForJobs: string[] = [];
  try {
    const { items: openJobs } = await jobRepository.list({ status: "PUBLISHED", limit: 50 });
    for (const job of openJobs) {
      for (const skill of job.requiredSkills) {
        const s = skill.toLowerCase();
        if (!requiredForJobs.includes(s)) requiredForJobs.push(s);
      }
    }
  } catch {
    // Fall back to the gaps from the resume analysis.
  }
  const gapSource = requiredForJobs.length > 0 ? requiredForJobs : skillGapBefore.map((s) => s.toLowerCase());
  const skillGapAfter = [...new Set(gapSource.filter((skill) => !owned.has(skill)))];

  // Deterministic merit-only score: how many resume gaps are now covered.
  const newlyCovered = skillGapBefore.filter((skill) => owned.has(skill.toLowerCase())).length;
  const scoreAfter = Math.min(100, Math.max(scoreBefore, scoreBefore + newlyCovered * 3));

  // Deterministic roadmap improvement: mark steps whose skills are all covered.
  let roadmapImprovement = 0;
  try {
    const roadmap = await CareerRoadmap.findOne({ candidateId, isDeleted: false }).exec();
    if (roadmap) {
      let changed = false;
      for (const step of roadmap.steps) {
        if (step.status !== "COMPLETED" && step.skills.length > 0 && step.skills.every((skill) => owned.has(skill.toLowerCase()))) {
          step.status = "COMPLETED";
          changed = true;
        }
      }
      if (changed) {
        roadmap.progress = calculateRoadmapProgress(roadmap.steps);
        await roadmap.save();
      }
      roadmapImprovement = roadmap.progress;
    }
  } catch {
    // best-effort
  }

  // Real previous assessments (historical results are never overwritten).
  const previousRows = await AssessmentHistory.find({ candidateId, isDeleted: false })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean()
    .exec();
  const previousAssessments = previousRows.map((a) => ({
    assessmentId: a._id.toString(),
    score: a.score,
    date: a.createdAt,
  }));

  // Create a new assessment identifier (never overwrite historical assessments).
  const newAssessmentId = `assess-${Date.now()}`;

  return {
    assessmentId: newAssessmentId,
    scoreBefore,
    scoreAfter,
    skillGapBefore,
    skillGapAfter,
    roadmapImprovement,
    previousAssessments,
  };
}