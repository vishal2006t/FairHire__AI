"use client";

import { Edit3, FileText, Plus, RefreshCw, Sparkles, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Label, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatRelative } from "@/lib/utils";
import { useSpeech, useSpeechSettings } from "@/lib/speech";

export interface ResumeListItem {
  id: string;
  fileName: string;
  fileType: string;
  revision: number;
  status: string;
  usedOcr: boolean;
  createdAt: string;
  fairhireScore: number | null;
  atsScore: number | null;
  biasSignals: number;
  recommendation: string | null;
  isBuiltResume?: boolean;
}

export function ResumeWorkspace({ resumes }: { resumes: ResumeListItem[] }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const { speak } = useSpeech();
  const { enabled: speechEnabled } = useSpeechSettings();

  async function handleFile(file: File) {
    setUploading(true);
    const toastId = toast.loading("Extracting text and running the fairness pipeline...");
    try {
      const formData = new FormData();
      formData.append("file", file);
      await apiClient.upload("/api/resumes", formData);
      toast.success("Analysis complete", { id: toastId });
      if (speechEnabled) {
        speak("Great! I've identified your key skills and academic profile. Let's build your personalized career roadmap.");
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Upload failed", { id: toastId });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handlePaste() {
    if (pastedText.trim().length < 120) {
      toast.error("Paste at least 120 characters of resume content");
      return;
    }
    setUploading(true);
    const toastId = toast.loading("Analysing pasted resume...");
    try {
      await apiClient.post("/api/resumes/text", { fileName: "pasted-resume.txt", content: pastedText });
      toast.success("Analysis complete", { id: toastId });
      if (speechEnabled) {
        speak("Great! I've identified your key skills and academic profile. Let's build your personalized career roadmap.");
      }
      setPastedText("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Analysis failed", { id: toastId });
    } finally {
      setUploading(false);
    }
  }

  async function reanalyze(id: string) {
    setBusyId(id);
    try {
      await apiClient.post(`/api/resumes/${id}/reanalyze`, {});
      toast.success("Resume re-analysed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Re-analysis failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      await apiClient.del(`/api/resumes/${id}`);
      toast.success("Resume deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Candidate Choice Header: Create Resume vs Upload Resume */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold text-[var(--foreground)]">Resume Creation & Analysis</h2>
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            Create an ATS-compliant resume from scratch with live preview, or upload an existing file to evaluate and improve.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
          <Link href="/candidate/resume-builder" className="flex-1 md:flex-initial">
            <Button variant="gradient" size="sm" className="w-full">
              <Plus className="h-3.5 w-3.5 mr-1" /> Create Resume
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 md:flex-initial"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5 mr-1" /> Upload Existing Resume
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle>Upload a resume</CardTitle>
            <CardDescription>PDF, DOCX, TXT or an image. Scanned files fall back to OCR automatically.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const file = event.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-6 py-10 text-center"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium">Drag and drop your resume</p>
              <p className="text-xs text-[var(--muted-foreground)]">Identity data is masked before scoring - always.</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              <Button type="button" variant="gradient" loading={uploading} onClick={() => fileInputRef.current?.click()}>
                Choose file
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Or paste resume text</CardTitle>
            <CardDescription>Fastest path - identical scoring pipeline, no file handling.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="resume-text">Resume content</Label>
            <Textarea
              id="resume-text"
              className="min-h-[168px]"
              placeholder="Paste your summary, skills, experience, projects and education..."
              value={pastedText}
              onChange={(event) => setPastedText(event.target.value)}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--muted-foreground)]">{pastedText.length} characters</span>
              <Button type="button" loading={uploading} onClick={handlePaste}>
                Analyse text
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {resumes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No resumes analysed yet"
          description="Upload or paste a resume to receive a FairHire score, ATS breakdown and an improvement plan."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => (
            <Card key={resume.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{resume.fileName}</CardTitle>
                    <CardDescription>
                      v{resume.revision} · {formatRelative(resume.createdAt)} {resume.usedOcr ? "· OCR" : ""}
                    </CardDescription>
                  </div>
                  <Badge tone={resume.status === "COMPLETED" ? "success" : resume.status === "FAILED" ? "danger" : "warning"}>
                    {resume.status.toLowerCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                    <span>FairHire</span>
                    <span className="tabular-nums">{resume.fairhireScore ?? "-"}/100</span>
                  </div>
                  <Progress value={resume.fairhireScore ?? 0} />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                    <span>ATS</span>
                    <span className="tabular-nums">{resume.atsScore ?? "-"}/100</span>
                  </div>
                  <Progress value={resume.atsScore ?? 0} tone="var(--accent)" />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {resume.recommendation ? <Badge tone={recommendationTone(resume.recommendation)}>{resume.recommendation}</Badge> : null}
                  <Badge tone={resume.biasSignals > 0 ? "warning" : "success"}>{resume.biasSignals} identity signals masked</Badge>
                </div>
              </CardContent>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] p-4">
                <Link href={`/candidate/resumes/${resume.id}`} className="flex-1 min-w-[100px]">
                  <Button variant="outline" size="sm" className="w-full">Full report</Button>
                </Link>
                <Link
                  href={
                    resume.isBuiltResume
                      ? `/candidate/resume-builder?id=${resume.id}`
                      : `/candidate/resume-builder?importResumeId=${resume.id}`
                  }
                >
                  <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">
                    <Edit3 className="h-3.5 w-3.5 mr-1" />
                    {resume.isBuiltResume ? "Edit" : "Review & Edit"}
                  </Button>
                </Link>
                <Button variant="ghost" size="icon" aria-label="Re-analyse" loading={busyId === resume.id} onClick={() => reanalyze(resume.id)}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => remove(resume.id)}>
                  <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
