"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Sparkles,
  Download,
  RotateCcw,
  Upload,
  UserCheck,
  Eye,
  Edit3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { ResumeBuilderForm } from "./resume-builder-form";
import { LiveResumePreview } from "./live-resume-preview";
import {
  DEFAULT_RESUME_DATA,
  type ResumeBuilderInput,
  type ResumeTemplateId,
} from "../types";

interface ResumeOption {
  id: string;
  fileName: string;
  revision: number;
  status: string;
  createdAt: string;
}

interface JobOption {
  id: string;
  title: string;
  companyName?: string;
}

interface ResumeBuilderViewProps {
  initialData?: ResumeBuilderInput | null;
  existingResumeId?: string | null;
  parsedResumes?: ResumeOption[];
  platformJobs?: JobOption[];
  userProfileName?: string;
  userEmail?: string;
}

export function ResumeBuilderView({
  initialData,
  existingResumeId,
  parsedResumes = [],
  platformJobs = [],
  userProfileName = "",
  userEmail = "",
}: ResumeBuilderViewProps) {
  const router = useRouter();
  const [currentId, setCurrentId] = useState<string | null>(existingResumeId || null);

  // Initialize data with fallback to localStorage or default
  const [resumeData, setResumeData] = useState<ResumeBuilderInput>(() => {
    if (initialData) return initialData;
    // Attempt to restore from localStorage
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("fairhire_resume_builder_draft");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.personalInfo?.fullName || parsed?.personalInfo?.email) {
            return parsed;
          }
        }
      } catch {
        // ignore
      }
    }
    return {
      ...DEFAULT_RESUME_DATA,
      personalInfo: {
        ...DEFAULT_RESUME_DATA.personalInfo,
        fullName: userProfileName,
        email: userEmail,
      },
    };
  });

  const [template, setTemplate] = useState<ResumeTemplateId>(resumeData.template || "modern");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [saving, setSaving] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<"editor" | "preview">("editor");

  // Keep template synchronized with data
  function handleTemplateChange(t: ResumeTemplateId) {
    setTemplate(t);
    setResumeData((prev) => ({ ...prev, template: t }));
  }

  // Local storage auto-sync on form edit
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  function handleDataChange(updated: ResumeBuilderInput) {
    setResumeData(updated);
    setSaveStatus("unsaved");

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      try {
        localStorage.setItem("fairhire_resume_builder_draft", JSON.stringify(updated));
        setSaveStatus("saved");
      } catch {
        // ignore
      }
    }, 800);
  }

  // Save to database
  async function handleSaveResume() {
    if (!resumeData.personalInfo.fullName.trim()) {
      toast.error("Please provide at least your Full Name.");
      return;
    }
    if (!resumeData.personalInfo.email.trim()) {
      toast.error("Please provide an Email address.");
      return;
    }

    setSaving(true);
    setSaveStatus("saving");
    const toastId = toast.loading("Saving resume to MongoDB...");
    try {
      if (currentId) {
        // Update
        const res = await apiClient.put<{ id: string }>(`/api/resumes/builder/${currentId}`, resumeData);
        setSaveStatus("saved");
        toast.success("Resume updated successfully!", { id: toastId });
      } else {
        // Create
        const res = await apiClient.post<{ id: string }>("/api/resumes/builder", resumeData);
        setCurrentId(res.id);
        setSaveStatus("saved");
        toast.success("Resume saved successfully!", { id: toastId });
        // Update URL without full refresh
        window.history.replaceState(null, "", `/candidate/resume-builder?id=${res.id}`);
      }
    } catch (err) {
      setSaveStatus("unsaved");
      toast.error("Failed to save resume. Please check your connection.", { id: toastId });
    } finally {
      setSaving(false);
    }
  }

  // Import from candidate profile
  async function handleImportFromProfile() {
    const toastId = toast.loading("Importing profile evidence...");
    try {
      const res = await apiClient.get<ResumeBuilderInput>("/api/resumes/builder?fromProfile=true");
      handleDataChange({
        ...res,
        template,
        title: resumeData.title || res.title,
      });
      toast.success("Imported skills and details from profile!", { id: toastId });
    } catch {
      toast.error("Could not import profile.", { id: toastId });
    }
  }

  // Import from an existing parsed resume
  async function handleImportParsed(resumeId: string) {
    if (!resumeId) return;
    const toastId = toast.loading("Translating parsed resume data...");
    try {
      const res = await apiClient.get<ResumeBuilderInput>(`/api/resumes/builder?importResumeId=${resumeId}`);
      handleDataChange({
        ...res,
        template,
        title: resumeData.title || res.title,
      });
      toast.success("Parsed resume imported! Review and adjust your details.", { id: toastId });
    } catch {
      toast.error("Failed to import parsed resume.", { id: toastId });
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.push("/candidate/resumes")}
            className="text-[var(--muted-foreground)]"
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> All Resumes
          </Button>

          <div className="min-w-0">
            <input
              type="text"
              aria-label="Resume title"
              value={resumeData.title || "My Resume"}
              onChange={(e) => handleDataChange({ ...resumeData, title: e.target.value })}
              className="font-bold text-sm sm:text-base text-[var(--foreground)] bg-transparent border-b border-transparent hover:border-[var(--border)] focus:border-indigo-500 focus:outline-none px-1 rounded truncate max-w-xs sm:max-w-md transition"
            />
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] px-1">
              {saveStatus === "saving" ? (
                <>
                  <Clock className="h-3 w-3 animate-spin text-amber-500" />
                  <span>Saving...</span>
                </>
              ) : saveStatus === "saved" ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  <span>Autosaved draft</span>
                </>
              ) : (
                <span>Unsaved changes</span>
              )}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Pre-fill / Import actions */}
          <div className="flex items-center gap-1">
            {parsedResumes.length > 0 && (
              <select
                aria-label="Import parsed resume"
                onChange={(e) => {
                  if (e.target.value) handleImportParsed(e.target.value);
                  e.target.value = "";
                }}
                defaultValue=""
                className="h-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition cursor-pointer"
              >
                <option value="" disabled>
                  Import Parsed Resume...
                </option>
                {parsedResumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName} (v{r.revision})
                  </option>
                ))}
              </select>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleImportFromProfile}
              title="Pre-fill details from your digital candidate profile"
            >
              <UserCheck className="h-3.5 w-3.5 mr-1" /> Pre-fill Profile
            </Button>
          </div>

          <Button
            type="button"
            variant="gradient"
            size="sm"
            loading={saving}
            onClick={handleSaveResume}
          >
            <Save className="h-3.5 w-3.5 mr-1" /> Save Resume
          </Button>
        </div>
      </div>

      {/* Mobile Switcher (Editor vs Preview) */}
      <div className="flex lg:hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        <button
          type="button"
          onClick={() => setActiveMobileTab("editor")}
          className={`flex-1 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition ${
            activeMobileTab === "editor"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted-foreground)]"
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" /> Editor
        </button>
        <button
          type="button"
          onClick={() => setActiveMobileTab("preview")}
          className={`flex-1 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition ${
            activeMobileTab === "preview"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted-foreground)]"
          }`}
        >
          <Eye className="h-3.5 w-3.5" /> Live Preview
        </button>
      </div>

      {/* Dual Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Editor Form */}
        <div className={`lg:col-span-6 xl:col-span-5 ${activeMobileTab === "preview" ? "hidden lg:block" : "block"}`}>
          <ResumeBuilderForm data={resumeData} onChange={handleDataChange} />
        </div>

        {/* Right: Live Resume Preview */}
        <div className={`lg:col-span-6 xl:col-span-7 sticky top-4 ${activeMobileTab === "editor" ? "hidden lg:block" : "block"}`}>
          <LiveResumePreview
            data={resumeData}
            template={template}
            onTemplateChange={handleTemplateChange}
            platformJobs={platformJobs}
          />
        </div>
      </div>
    </div>
  );
}
