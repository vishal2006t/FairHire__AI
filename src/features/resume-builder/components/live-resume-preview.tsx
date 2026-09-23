"use client";

import { useRef, useState } from "react";
import { Download, Printer, Sparkles, Target, ZoomIn, ZoomOut, Maximize2, LayoutTemplate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResumeSheet } from "./resume-templates";
import { JobOptimizationModal } from "./job-optimization-modal";
import type { ResumeBuilderInput, ResumeTemplateId } from "../types";

interface LiveResumePreviewProps {
  data: ResumeBuilderInput;
  template: ResumeTemplateId;
  onTemplateChange: (template: ResumeTemplateId) => void;
  platformJobs?: Array<{ id: string; title: string; companyName?: string }>;
}

export function LiveResumePreview({
  data,
  template,
  onTemplateChange,
  platformJobs = [],
}: LiveResumePreviewProps) {
  const [zoom, setZoom] = useState<number>(85); // percentage
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const printContainerRef = useRef<HTMLDivElement>(null);

  function handlePrint() {
    window.print();
  }

  const templates: { id: ResumeTemplateId; label: string }[] = [
    { id: "modern", label: "Modern" },
    { id: "classic", label: "Classic" },
    { id: "minimal", label: "Minimal" },
  ];

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
        {/* Template switcher */}
        <div className="flex items-center gap-1 bg-[var(--surface-muted)] p-1 rounded-xl">
          <LayoutTemplate className="h-3.5 w-3.5 text-[var(--muted-foreground)] ml-1.5 mr-0.5" />
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTemplateChange(t.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                template === t.id
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs font-semibold"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center gap-1 border border-[var(--border)] rounded-xl px-2 py-1 text-xs text-[var(--muted-foreground)]">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(50, prev - 10))}
              className="hover:text-[var(--foreground)] p-0.5"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="tabular-nums w-9 text-center text-[11px]">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(120, prev + 10))}
              className="hover:text-[var(--foreground)] p-0.5"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(85)}
              className="hover:text-[var(--foreground)] p-0.5 ml-1 border-l border-[var(--border)] pl-1.5"
              title="Reset Zoom"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          {/* Optimize for Job */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setJobModalOpen(true)}
            className="text-teal-600 dark:text-teal-400 border-teal-500/30 hover:bg-teal-500/10"
          >
            <Target className="h-3.5 w-3.5 mr-1" />
            Optimize for Job
          </Button>

          {/* Download / Print PDF */}
          <Button
            type="button"
            variant="gradient"
            size="sm"
            onClick={handlePrint}
            title="Export high-fidelity ATS PDF"
          >
            <Download className="h-3.5 w-3.5 mr-1" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* A4 Preview Canvas Container */}
      <div className="flex-1 overflow-auto rounded-2xl border border-[var(--border)] bg-slate-900/40 p-4 flex justify-center items-start min-h-[680px]">
        <div
          ref={printContainerRef}
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: "top center",
            transition: "transform 0.15s ease-out",
          }}
          className="print-resume-sheet transition-transform"
        >
          <ResumeSheet data={data} template={template} />
        </div>
      </div>

      {/* Job Optimization Modal */}
      <JobOptimizationModal
        isOpen={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        resumeData={data}
        platformJobs={platformJobs}
      />
    </div>
  );
}
