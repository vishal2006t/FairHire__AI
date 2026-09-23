import type {
  ResumeAchievementItem,
  ResumeCertificationItem,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeLanguageItem,
  ResumeOptionalSections,
  ResumePersonalInfo,
  ResumeProjectItem,
  ResumeSkillCategory,
  ResumeTemplateId,
} from "@/db/schema";
import type { ResumeBuilderInput } from "@/services/resume/resume-builder.service";

export type {
  ResumeAchievementItem,
  ResumeCertificationItem,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeLanguageItem,
  ResumeOptionalSections,
  ResumePersonalInfo,
  ResumeProjectItem,
  ResumeSkillCategory,
  ResumeTemplateId,
  ResumeBuilderInput,
};

export type BuilderSectionId =
  | "personal"
  | "summary"
  | "education"
  | "skills"
  | "projects"
  | "experience"
  | "certifications"
  | "achievements"
  | "languages"
  | "optional";

export const DEFAULT_RESUME_DATA: ResumeBuilderInput = {
  title: "Untitled Resume",
  template: "modern",
  personalInfo: {
    fullName: "",
    professionalTitle: "",
    email: "",
    phone: "",
    location: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
  },
  summary: "",
  education: [],
  skills: [
    { category: "Programming Languages", skills: [] },
    { category: "Frameworks & Libraries", skills: [] },
    { category: "Databases", skills: [] },
    { category: "Tools & Cloud", skills: [] },
  ],
  projects: [],
  experience: [],
  certifications: [],
  achievements: [],
  languages: [],
  optionalSections: {
    publications: [],
    volunteer: [],
    interests: [],
  },
};

export const STANDARD_SKILL_CATEGORIES = [
  "Programming Languages",
  "Frameworks & Libraries",
  "Databases",
  "Tools & Technologies",
  "Cloud & DevOps",
  "Other Technical Skills",
];

export const LANGUAGE_PROFICIENCIES = ["Native", "Fluent", "Professional", "Intermediate", "Basic"];
