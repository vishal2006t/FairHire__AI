"use client";

import { useState } from "react";
import {
  User,
  FileText,
  GraduationCap,
  Wrench,
  FolderGit2,
  Briefcase,
  Award,
  Trophy,
  Languages,
  Plus,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Check,
  BookOpen,
  Heart,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import {
  LANGUAGE_PROFICIENCIES,
  STANDARD_SKILL_CATEGORIES,
  type BuilderSectionId,
  type ResumeAchievementItem,
  type ResumeBuilderInput,
  type ResumeCertificationItem,
  type ResumeEducationItem,
  type ResumeExperienceItem,
  type ResumeLanguageItem,
  type ResumeProjectItem,
  type ResumeSkillCategory,
} from "../types";
import { AiAssistModal } from "./ai-assist-modal";

interface ResumeBuilderFormProps {
  data: ResumeBuilderInput;
  onChange: (updated: ResumeBuilderInput) => void;
}

export function ResumeBuilderForm({ data, onChange }: ResumeBuilderFormProps) {
  const [activeSection, setActiveSection] = useState<BuilderSectionId>("personal");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiModal, setAiModal] = useState<{
    isOpen: boolean;
    original: string;
    suggestion: string;
    reason: string;
    onApply: (refined: string) => void;
  }>({
    isOpen: false,
    original: "",
    suggestion: "",
    reason: "",
    onApply: () => {},
  });

  // Local helper to update data cleanly
  function update<K extends keyof ResumeBuilderInput>(key: K, value: ResumeBuilderInput[K]) {
    onChange({ ...data, [key]: value });
  }

  // AI Assistance trigger
  async function triggerAiAssist(
    action: "summary" | "bullet" | "readability",
    text: string,
    context?: any,
    onApplyCallback?: (refined: string) => void,
  ) {
    if (!text.trim()) {
      toast.error("Please enter some text before requesting AI assistance.");
      return;
    }
    setAiLoading(true);
    const toastId = toast.loading("Analyzing phrasing with AI...");
    try {
      const res = await apiClient.post<{ original: string; suggestion: string; reason: string }>(
        "/api/resumes/builder/ai-assist",
        { action, text, context },
      );
      toast.dismiss(toastId);
      setAiModal({
        isOpen: true,
        original: res.original,
        suggestion: res.suggestion,
        reason: res.reason,
        onApply: (refined) => {
          if (onApplyCallback) onApplyCallback(refined);
        },
      });
    } catch {
      toast.error("AI assistance unavailable right now.", { id: toastId });
    } finally {
      setAiLoading(false);
    }
  }

  /* ---------------- Section Navigation ---------------- */
  const sections: { id: BuilderSectionId; label: string; icon: any }[] = [
    { id: "personal", label: "Personal", icon: User },
    { id: "summary", label: "Summary", icon: FileText },
    { id: "education", label: "Education", icon: GraduationCap },
    { id: "skills", label: "Skills", icon: Wrench },
    { id: "projects", label: "Projects", icon: FolderGit2 },
    { id: "experience", label: "Experience", icon: Briefcase },
    { id: "certifications", label: "Certifications", icon: Award },
    { id: "achievements", label: "Achievements", icon: Trophy },
    { id: "languages", label: "Languages", icon: Languages },
    { id: "optional", label: "Optional", icon: BookOpen },
  ];

  return (
    <div className="space-y-4">
      {/* Section tabs */}
      <div className="flex gap-1 overflow-x-auto pb-2 scroll-thin border-b border-[var(--border)]">
        {sections.map((s) => {
          const Icon = s.icon;
          const isActive = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSection(s.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Form sections */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-6">
        {/* A. PERSONAL INFORMATION */}
        {activeSection === "personal" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">Personal Information</h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Required for employer contact. Sensitive identity data is protected.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="full-name">Full Name *</Label>
                <Input
                  id="full-name"
                  placeholder="e.g. Maya Chen"
                  value={data.personalInfo.fullName}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, fullName: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="pro-title">Professional Title</Label>
                <Input
                  id="pro-title"
                  placeholder="e.g. Full Stack Engineer | CS Undergrad"
                  value={data.personalInfo.professionalTitle || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, professionalTitle: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="maya.chen@example.com"
                  value={data.personalInfo.email}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, email: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="+91 98765 43210"
                  value={data.personalInfo.phone || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, phone: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  placeholder="Bangalore, India"
                  value={data.personalInfo.location || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, location: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="linkedin">LinkedIn URL</Label>
                <Input
                  id="linkedin"
                  placeholder="https://linkedin.com/in/mayachen"
                  value={data.personalInfo.linkedinUrl || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, linkedinUrl: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="github">GitHub URL</Label>
                <Input
                  id="github"
                  placeholder="https://github.com/mayachen"
                  value={data.personalInfo.githubUrl || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, githubUrl: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="portfolio">Portfolio URL</Label>
                <Input
                  id="portfolio"
                  placeholder="https://mayachen.dev"
                  value={data.personalInfo.portfolioUrl || ""}
                  onChange={(e) =>
                    update("personalInfo", { ...data.personalInfo, portfolioUrl: e.target.value })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* B. PROFESSIONAL SUMMARY */}
        {activeSection === "summary" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Professional Summary</h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Brief 2-4 sentence overview of your technical background and career goals.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={aiLoading}
                onClick={() =>
                  triggerAiAssist(
                    "summary",
                    data.summary,
                    { title: data.personalInfo.professionalTitle },
                    (refined) => update("summary", refined),
                  )
                }
              >
                <Sparkles className="h-3.5 w-3.5 text-indigo-500 mr-1.5" />
                Improve with AI
              </Button>
            </div>

            <div>
              <Textarea
                placeholder="Passionate Software Engineer with hands-on experience building scalable web applications using React, TypeScript, and Node.js..."
                value={data.summary}
                onChange={(e) => update("summary", e.target.value)}
                className="min-h-[140px] leading-relaxed"
              />
              <span className="text-[11px] text-[var(--muted-foreground)] mt-1 block">
                {data.summary.length} characters
              </span>
            </div>
          </div>
        )}

        {/* C. EDUCATION */}
        {activeSection === "education" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Education</h3>
                <p className="text-xs text-[var(--muted-foreground)]">Degrees, colleges, and academic achievements.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newEdu: ResumeEducationItem = {
                    id: String(Date.now()),
                    degree: "",
                    institution: "",
                    location: "",
                    startYear: "",
                    endYear: "",
                    cgpa: "",
                    relevantCoursework: "",
                  };
                  update("education", [...data.education, newEdu]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Education
              </Button>
            </div>

            {data.education.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No education entries added yet. Click &quot;Add Education&quot; to begin.
              </div>
            ) : (
              <div className="space-y-4">
                {data.education.map((edu, idx) => (
                  <div
                    key={edu.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3 relative group"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-[var(--foreground)]">Education #{idx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          update(
                            "education",
                            data.education.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Degree / Diploma *</Label>
                        <Input
                          placeholder="B.Tech in Computer Science"
                          value={edu.degree}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, degree: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                      <div>
                        <Label>Institution / University *</Label>
                        <Input
                          placeholder="IIT Madras / National Institute of Technology"
                          value={edu.institution}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, institution: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                      <div>
                        <Label>Start Year</Label>
                        <Input
                          placeholder="2021"
                          value={edu.startYear || ""}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, startYear: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                      <div>
                        <Label>End Year / Expected</Label>
                        <Input
                          placeholder="2025"
                          value={edu.endYear || ""}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, endYear: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                      <div>
                        <Label>CGPA / Percentage</Label>
                        <Input
                          placeholder="8.8 / 10 or 85%"
                          value={edu.cgpa || ""}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, cgpa: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                      <div>
                        <Label>Relevant Coursework (optional)</Label>
                        <Input
                          placeholder="Data Structures, DBMS, Operating Systems"
                          value={edu.relevantCoursework || ""}
                          onChange={(e) => {
                            const updated = [...data.education];
                            updated[idx] = { ...updated[idx]!, relevantCoursework: e.target.value };
                            update("education", updated);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* D. SKILLS */}
        {activeSection === "skills" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Technical Skills</h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Organized by category for ATS parsing. Real skills only.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newCat: ResumeSkillCategory = {
                    category: "Other Technical Skills",
                    skills: [],
                  };
                  update("skills", [...data.skills, newCat]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Category
              </Button>
            </div>

            <div className="space-y-4">
              {data.skills.map((cat, cIdx) => (
                <div key={cIdx} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      className="max-w-[240px] font-semibold text-xs"
                      value={cat.category}
                      onChange={(e) => {
                        const updated = [...data.skills];
                        updated[cIdx] = { ...updated[cIdx]!, category: e.target.value };
                        update("skills", updated);
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        update(
                          "skills",
                          data.skills.filter((_, i) => i !== cIdx),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {cat.skills.map((s, sIdx) => (
                        <span
                          key={sIdx}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--foreground)] shadow-xs"
                        >
                          {s}
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...data.skills];
                              updated[cIdx] = {
                                ...updated[cIdx]!,
                                skills: updated[cIdx]!.skills.filter((_, i) => i !== sIdx),
                              };
                              update("skills", updated);
                            }}
                            className="text-[var(--muted-foreground)] hover:text-[var(--danger)]"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Input
                        placeholder="Type skill name and press enter or click Add..."
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const val = (e.currentTarget.value || "").trim();
                            if (val && !cat.skills.includes(val)) {
                              const updated = [...data.skills];
                              updated[cIdx] = {
                                ...updated[cIdx]!,
                                skills: [...updated[cIdx]!.skills, val],
                              };
                              update("skills", updated);
                              e.currentTarget.value = "";
                            }
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* E. PROJECTS */}
        {activeSection === "projects" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Projects</h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Highlight real engineering projects and tangible contributions.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newProj: ResumeProjectItem = {
                    id: String(Date.now()),
                    name: "",
                    description: "",
                    technologies: [],
                    githubUrl: "",
                    liveDemoUrl: "",
                    keyContributions: [""],
                  };
                  update("projects", [...data.projects, newProj]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Project
              </Button>
            </div>

            {data.projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No projects added. Technical projects are highly influential for recruiters.
              </div>
            ) : (
              <div className="space-y-4">
                {data.projects.map((proj, pIdx) => (
                  <div key={proj.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-[var(--foreground)]">Project #{pIdx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          update(
                            "projects",
                            data.projects.filter((_, i) => i !== pIdx),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Project Name *</Label>
                        <Input
                          placeholder="e.g. Distributed Task Queue"
                          value={proj.name}
                          onChange={(e) => {
                            const updated = [...data.projects];
                            updated[pIdx] = { ...updated[pIdx]!, name: e.target.value };
                            update("projects", updated);
                          }}
                        />
                      </div>

                      <div>
                        <Label>Technologies Used (comma separated)</Label>
                        <Input
                          placeholder="Go, Redis, Docker, gRPC"
                          value={proj.technologies.join(", ")}
                          onChange={(e) => {
                            const techs = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
                            const updated = [...data.projects];
                            updated[pIdx] = { ...updated[pIdx]!, technologies: techs };
                            update("projects", updated);
                          }}
                        />
                      </div>

                      <div>
                        <Label>GitHub URL</Label>
                        <Input
                          placeholder="https://github.com/mayachen/task-queue"
                          value={proj.githubUrl || ""}
                          onChange={(e) => {
                            const updated = [...data.projects];
                            updated[pIdx] = { ...updated[pIdx]!, githubUrl: e.target.value };
                            update("projects", updated);
                          }}
                        />
                      </div>

                      <div>
                        <Label>Live Demo URL (optional)</Label>
                        <Input
                          placeholder="https://taskqueue.demo.app"
                          value={proj.liveDemoUrl || ""}
                          onChange={(e) => {
                            const updated = [...data.projects];
                            updated[pIdx] = { ...updated[pIdx]!, liveDemoUrl: e.target.value };
                            update("projects", updated);
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <Label>Short Description</Label>
                        <button
                          type="button"
                          className="text-[11px] text-indigo-500 hover:underline flex items-center gap-1"
                          onClick={() =>
                            triggerAiAssist(
                              "summary",
                              proj.description,
                              { title: proj.name },
                              (refined) => {
                                const updated = [...data.projects];
                                updated[pIdx] = { ...updated[pIdx]!, description: refined };
                                update("projects", updated);
                              },
                            )
                          }
                        >
                          <Sparkles className="h-3 w-3" /> Polish with AI
                        </button>
                      </div>
                      <Textarea
                        placeholder="Built a fault-tolerant job scheduler handling asynchronous task queues with Redis..."
                        value={proj.description}
                        onChange={(e) => {
                          const updated = [...data.projects];
                          updated[pIdx] = { ...updated[pIdx]!, description: e.target.value };
                          update("projects", updated);
                        }}
                      />
                    </div>

                    {/* Bullet contributions */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <Label>Key Bullet Contributions</Label>
                        <button
                          type="button"
                          className="text-[11px] text-indigo-500 hover:underline flex items-center gap-1"
                          onClick={() => {
                            const updated = [...data.projects];
                            const current = updated[pIdx]!.keyContributions || [];
                            updated[pIdx] = {
                              ...updated[pIdx]!,
                              keyContributions: [...current, ""],
                            };
                            update("projects", updated);
                          }}
                        >
                          + Add Bullet
                        </button>
                      </div>

                      {(proj.keyContributions || []).map((bullet, bIdx) => (
                        <div key={bIdx} className="flex gap-2 items-center">
                          <Input
                            placeholder="Architected consumer worker nodes scaling throughput by 40%..."
                            value={bullet}
                            onChange={(e) => {
                              const updated = [...data.projects];
                              const copy = [...(updated[pIdx]!.keyContributions || [])];
                              copy[bIdx] = e.target.value;
                              updated[pIdx] = { ...updated[pIdx]!, keyContributions: copy };
                              update("projects", updated);
                            }}
                          />
                          <button
                            type="button"
                            title="Improve bullet with AI"
                            className="p-1.5 rounded-lg text-indigo-500 hover:bg-[var(--surface)] transition shrink-0"
                            onClick={() =>
                              triggerAiAssist("bullet", bullet, {}, (refined) => {
                                const updated = [...data.projects];
                                const copy = [...(updated[pIdx]!.keyContributions || [])];
                                copy[bIdx] = refined;
                                updated[pIdx] = { ...updated[pIdx]!, keyContributions: copy };
                                update("projects", updated);
                              })
                            }
                          >
                            <Sparkles className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            className="p-1.5 text-[var(--muted-foreground)] hover:text-[var(--danger)] transition shrink-0"
                            onClick={() => {
                              const updated = [...data.projects];
                              const copy = updated[pIdx]!.keyContributions?.filter((_, i) => i !== bIdx);
                              updated[pIdx] = { ...updated[pIdx]!, keyContributions: copy };
                              update("projects", updated);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* F. EXPERIENCE / INTERNSHIPS */}
        {activeSection === "experience" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Experience & Internships</h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Employment, internships, and research apprenticeships.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newExp: ResumeExperienceItem = {
                    id: String(Date.now()),
                    title: "",
                    company: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    current: false,
                    description: "",
                    keyContributions: [""],
                  };
                  update("experience", [...data.experience, newExp]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Experience
              </Button>
            </div>

            {data.experience.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No experience entries added. Internships, freelance work, and college teaching assistantships can be added here.
              </div>
            ) : (
              <div className="space-y-4">
                {data.experience.map((exp, eIdx) => (
                  <div key={exp.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-[var(--foreground)]">Role #{eIdx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          update(
                            "experience",
                            data.experience.filter((_, i) => i !== eIdx),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Job / Internship Title *</Label>
                        <Input
                          placeholder="Software Engineering Intern"
                          value={exp.title}
                          onChange={(e) => {
                            const updated = [...data.experience];
                            updated[eIdx] = { ...updated[eIdx]!, title: e.target.value };
                            update("experience", updated);
                          }}
                        />
                      </div>

                      <div>
                        <Label>Company / Organization *</Label>
                        <Input
                          placeholder="Acme Corp"
                          value={exp.company}
                          onChange={(e) => {
                            const updated = [...data.experience];
                            updated[eIdx] = { ...updated[eIdx]!, company: e.target.value };
                            update("experience", updated);
                          }}
                        />
                      </div>

                      <div>
                        <Label>Location</Label>
                        <Input
                          placeholder="Remote / Bangalore"
                          value={exp.location || ""}
                          onChange={(e) => {
                            const updated = [...data.experience];
                            updated[eIdx] = { ...updated[eIdx]!, location: e.target.value };
                            update("experience", updated);
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label>Start Date</Label>
                          <Input
                            placeholder="May 2024"
                            value={exp.startDate || ""}
                            onChange={(e) => {
                              const updated = [...data.experience];
                              updated[eIdx] = { ...updated[eIdx]!, startDate: e.target.value };
                              update("experience", updated);
                            }}
                          />
                        </div>
                        <div>
                          <Label>End Date</Label>
                          <Input
                            placeholder="Aug 2024"
                            disabled={exp.current}
                            value={exp.current ? "Present" : exp.endDate || ""}
                            onChange={(e) => {
                              const updated = [...data.experience];
                              updated[eIdx] = { ...updated[eIdx]!, endDate: e.target.value };
                              update("experience", updated);
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[var(--foreground)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exp.current || false}
                        onChange={(e) => {
                          const updated = [...data.experience];
                          updated[eIdx] = { ...updated[eIdx]!, current: e.target.checked };
                          update("experience", updated);
                        }}
                        className="rounded border-[var(--border)]"
                      />
                      I currently work here
                    </label>

                    {/* Bullet contributions */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <Label>Key Responsibilities & Impact</Label>
                        <button
                          type="button"
                          className="text-[11px] text-indigo-500 hover:underline flex items-center gap-1"
                          onClick={() => {
                            const updated = [...data.experience];
                            const current = updated[eIdx]!.keyContributions || [];
                            updated[eIdx] = {
                              ...updated[eIdx]!,
                              keyContributions: [...current, ""],
                            };
                            update("experience", updated);
                          }}
                        >
                          + Add Bullet
                        </button>
                      </div>

                      {(exp.keyContributions || []).map((bullet, bIdx) => (
                        <div key={bIdx} className="flex gap-2 items-center">
                          <Input
                            placeholder="Developed REST API endpoints in FastAPI reducing latency by 25%..."
                            value={bullet}
                            onChange={(e) => {
                              const updated = [...data.experience];
                              const copy = [...(updated[eIdx]!.keyContributions || [])];
                              copy[bIdx] = e.target.value;
                              updated[eIdx] = { ...updated[eIdx]!, keyContributions: copy };
                              update("experience", updated);
                            }}
                          />
                          <button
                            type="button"
                            title="Improve bullet with AI"
                            className="p-1.5 rounded-lg text-indigo-500 hover:bg-[var(--surface)] transition shrink-0"
                            onClick={() =>
                              triggerAiAssist("bullet", bullet, {}, (refined) => {
                                const updated = [...data.experience];
                                const copy = [...(updated[eIdx]!.keyContributions || [])];
                                copy[bIdx] = refined;
                                updated[eIdx] = { ...updated[eIdx]!, keyContributions: copy };
                                update("experience", updated);
                              })
                            }
                          >
                            <Sparkles className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            className="p-1.5 text-[var(--muted-foreground)] hover:text-[var(--danger)] transition shrink-0"
                            onClick={() => {
                              const updated = [...data.experience];
                              const copy = updated[eIdx]!.keyContributions?.filter((_, i) => i !== bIdx);
                              updated[eIdx] = { ...updated[eIdx]!, keyContributions: copy };
                              update("experience", updated);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* G. CERTIFICATIONS */}
        {activeSection === "certifications" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Certifications</h3>
                <p className="text-xs text-[var(--muted-foreground)]">Recognized industry and technical credentials.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newCert: ResumeCertificationItem = {
                    id: String(Date.now()),
                    name: "",
                    issuer: "",
                    issueDate: "",
                  };
                  update("certifications", [...data.certifications, newCert]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Certification
              </Button>
            </div>

            {data.certifications.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No certifications added. E.g. AWS Certified Developer, MongoDB Associate Developer.
              </div>
            ) : (
              <div className="space-y-3">
                {data.certifications.map((c, cIdx) => (
                  <div key={c.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 grid gap-3 sm:grid-cols-3 items-end">
                    <div>
                      <Label>Certification Name</Label>
                      <Input
                        placeholder="AWS Certified Cloud Practitioner"
                        value={c.name}
                        onChange={(e) => {
                          const updated = [...data.certifications];
                          updated[cIdx] = { ...updated[cIdx]!, name: e.target.value };
                          update("certifications", updated);
                        }}
                      />
                    </div>
                    <div>
                      <Label>Issuing Organization</Label>
                      <Input
                        placeholder="Amazon Web Services"
                        value={c.issuer}
                        onChange={(e) => {
                          const updated = [...data.certifications];
                          updated[cIdx] = { ...updated[cIdx]!, issuer: e.target.value };
                          update("certifications", updated);
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <Label>Date / Year</Label>
                        <Input
                          placeholder="2024"
                          value={c.issueDate || ""}
                          onChange={(e) => {
                            const updated = [...data.certifications];
                            updated[cIdx] = { ...updated[cIdx]!, issueDate: e.target.value };
                            update("certifications", updated);
                          }}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          update(
                            "certifications",
                            data.certifications.filter((_, i) => i !== cIdx),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* H. ACHIEVEMENTS */}
        {activeSection === "achievements" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Achievements & Honors</h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Hackathons, competitive programming, scholarships, publications.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newAch: ResumeAchievementItem = {
                    id: String(Date.now()),
                    title: "",
                    description: "",
                  };
                  update("achievements", [...data.achievements, newAch]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Achievement
              </Button>
            </div>

            {data.achievements.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No achievements added yet.
              </div>
            ) : (
              <div className="space-y-3">
                {data.achievements.map((a, aIdx) => (
                  <div key={a.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-2">
                    <div className="flex justify-between items-center">
                      <Label>Achievement Title</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          update(
                            "achievements",
                            data.achievements.filter((_, i) => i !== aIdx),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>
                    <Input
                      placeholder="1st Place, National AI Hackathon 2024"
                      value={a.title}
                      onChange={(e) => {
                        const updated = [...data.achievements];
                        updated[aIdx] = { ...updated[aIdx]!, title: e.target.value };
                        update("achievements", updated);
                      }}
                    />
                    <Input
                      placeholder="Brief details or impact (e.g., Selected among 400+ participating teams)..."
                      value={a.description || ""}
                      onChange={(e) => {
                        const updated = [...data.achievements];
                        updated[aIdx] = { ...updated[aIdx]!, description: e.target.value };
                        update("achievements", updated);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* I. LANGUAGES */}
        {activeSection === "languages" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Languages</h3>
                <p className="text-xs text-[var(--muted-foreground)]">Spoken or written languages.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const newLang: ResumeLanguageItem = {
                    id: String(Date.now()),
                    language: "",
                    proficiency: "Fluent",
                  };
                  update("languages", [...data.languages, newLang]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Language
              </Button>
            </div>

            {data.languages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                No languages added yet.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.languages.map((l, lIdx) => (
                  <div key={l.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 flex gap-2 items-center">
                    <Input
                      placeholder="English / Hindi / Spanish"
                      value={l.language}
                      onChange={(e) => {
                        const updated = [...data.languages];
                        updated[lIdx] = { ...updated[lIdx]!, language: e.target.value };
                        update("languages", updated);
                      }}
                    />
                    <Select
                      className="w-32"
                      value={l.proficiency}
                      onChange={(e) => {
                        const updated = [...data.languages];
                        updated[lIdx] = { ...updated[lIdx]!, proficiency: e.target.value };
                        update("languages", updated);
                      }}
                    >
                      {LANGUAGE_PROFICIENCIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        update(
                          "languages",
                          data.languages.filter((_, i) => i !== lIdx),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* J. OPTIONAL SECTIONS */}
        {activeSection === "optional" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">Optional Sections</h3>
              <p className="text-xs text-[var(--muted-foreground)]">Publications, volunteer work, and personal interests.</p>
            </div>

            <div className="space-y-3">
              <div>
                <Label>Personal Interests & Hobbies (comma separated)</Label>
                <Input
                  placeholder="Open Source, Competitive Chess, Autonomous Robotics, Technical Writing"
                  value={data.optionalSections?.interests?.join(", ") || ""}
                  onChange={(e) => {
                    const interests = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
                    update("optionalSections", {
                      ...data.optionalSections,
                      interests,
                    });
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* AI Modal */}
      <AiAssistModal
        isOpen={aiModal.isOpen}
        onClose={() => setAiModal((prev) => ({ ...prev, isOpen: false }))}
        originalText={aiModal.original}
        suggestedText={aiModal.suggestion}
        reason={aiModal.reason}
        onApply={aiModal.onApply}
      />
    </div>
  );
}
