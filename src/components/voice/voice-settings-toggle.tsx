"use client";

import { Volume2, VolumeX, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { useSpeech, useSpeechSettings, pauseSpeech, resumeSpeech } from "@/lib/speech";
import { cn } from "@/lib/utils";

/**
 * Voice control for the dashboard header.
 * Supports Voice ON/OFF, stop speaking, and a small speed slider.
 * Preferences persist in localStorage via useSpeechSettings.
 */
export function VoiceSettingsToggle() {
  const [mounted, setMounted] = useState(false);
  const { enabled, toggle, speed, setSpeed } = useSpeechSettings();
  const { stop, isSpeaking } = useSpeech();
  const [paused, setPaused] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  function handleToggle() {
    toggle();
    if (enabled) stop();
  }

  function handlePauseResume() {
    if (paused) {
      resumeSpeech();
      setPaused(false);
    } else {
      pauseSpeech();
      setPaused(true);
    }
  }

  // During SSR and initial client hydration before mount, render deterministic state matching SSR defaults (enabled: true)
  const isVoiceEnabled = mounted ? enabled : true;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isVoiceEnabled ? "Voice feedback on" : "Voice feedback off"}
        title={isVoiceEnabled ? "Voice feedback on" : "Voice feedback off"}
        className={cn(
          "relative hidden rounded-xl border border-[var(--border)] p-2 text-[var(--muted-foreground)] transition hover:text-[var(--foreground)] sm:block",
          isVoiceEnabled && "text-[var(--accent)]"
        )}
      >
        {isVoiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>

      {mounted && isSpeaking ? (
        <div className="absolute right-0 top-full z-50 mt-2 hidden sm:block">
          <div className="flex min-w-[140px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
            <button
              type="button"
              onClick={handlePauseResume}
              aria-label={paused ? "Resume speech" : "Pause speech"}
              className="grid h-7 w-7 place-items-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stop();
                setPaused(false);
              }}
              aria-label="Stop speaking"
              className="grid h-7 w-7 place-items-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--danger)]"
            >
              <VolumeX className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSpeed((v) => !v)}
              aria-label="Speech speed"
              className="grid h-7 w-7 place-items-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {mounted && showSpeed ? (
        <div className="absolute right-0 top-full z-50 mt-2 hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-lg sm:block">
          <label className="mb-1 block text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">Speech speed</label>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-36 accent-[var(--accent)]"
            aria-label="Speech speed control"
          />
          <p className="mt-1 text-right text-xs text-[var(--muted-foreground)]">{speed.toFixed(1)}x</p>
        </div>
      ) : null}
    </div>
  );
}