"use client";

import { useEffect, useRef } from "react";
import { useSpeech, useSpeechSettings } from "@/lib/speech";

export interface VoiceAnnouncement {
  /** Unique key so the same message is only spoken once per mount. */
  key: string;
  /** The text to speak. */
  text: string;
}

/**
 * Announces meaningful AI/user feedback via browser text-to-speech.
 * Only speaks messages marked as meaningful - never tiny UI labels.
 * Deduplicates by key so React Strict Mode / re-renders don't repeat speech.
 */
export function VoiceAnnouncer({ announcements }: { announcements: VoiceAnnouncement[] }) {
  const { speak } = useSpeech();
  const { enabled } = useSpeechSettings();
  const spoken = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;
    // Speak announcements in order, skipping ones already announced.
    for (const announcement of announcements) {
      if (!announcement?.text || spoken.current.has(announcement.key)) continue;
      spoken.current.add(announcement.key);
      speak(announcement.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcements, enabled]);

  return null;
}

/**
 * Speaks the returning-user / new-account greeting exactly once per session.
 * - New account:
 *   "Welcome to FairHire, [User Name]. Welcome to your skill identification journey. We'll analyze your skills, education, projects, and interests to understand your strengths and help guide your future career."
 * - Returning:
 *   "Welcome back, [User Name]."
 */
export function VoiceWelcome({ name }: { name: string }) {
  const { speak } = useSpeech();
  const { enabled } = useSpeechSettings();
  const first = name.split(" ")[0] || name;
  const hasSpokenWelcome = useRef(false);

  useEffect(() => {
    if (!enabled || hasSpokenWelcome.current) return;
    hasSpokenWelcome.current = true;

    // Detect a freshly created account (set by the register form).
    let isNew = false;
    try {
      if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("fairhire-new-user")) {
        isNew = true;
        sessionStorage.removeItem("fairhire-new-user");
      }
    } catch {
      // sessionStorage unavailable - treat as returning user.
    }

    if (isNew) {
      speak(
        `Welcome to FairHire, ${name}. Welcome to your skill identification journey. We'll analyze your skills, education, projects, and interests to understand your strengths and help guide your future career.`
      );
    } else {
      speak(`Welcome back, ${first}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return null;
}

/**
 * Speaks the skill identification and roadmap transition message after resume analysis.
 * "Great! I've analyzed your resume. You are currently in your [second year] of [Computer Science and Engineering]. I've identified your key skills and prepared your personalized career roadmap."
 */
export function VoiceResumeAnalyzed({
  resumeId,
  stageLabel,
  departmentName,
}: {
  resumeId: string;
  stageLabel?: string;
  departmentName?: string;
}) {
  const { speak } = useSpeech();
  const { enabled } = useSpeechSettings();
  const hasSpoken = useRef(false);

  useEffect(() => {
    if (!enabled || hasSpoken.current) return;
    hasSpoken.current = true;

    if (stageLabel && departmentName && departmentName !== "Unknown") {
      speak(
        `Great! I've analyzed your resume. You are currently in your ${stageLabel.toLowerCase()} of ${departmentName}. I've identified your key skills and prepared your personalized career roadmap.`
      );
    } else {
      speak(
        "Great! I've identified your key skills and academic profile. Let's build your personalized career roadmap."
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId, enabled]);

  return null;
}