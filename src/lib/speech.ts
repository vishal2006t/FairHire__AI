"use client";

/**
 * Speech Synthesis Utility for FairHire Candidate Dashboard
 *
 * Provides a reusable hook for browser-native text-to-speech.
 * Uses window.speechSynthesis / SpeechSynthesisUtterance.
 *
 * Prevents duplicate speech on React Strict Mode re-renders
 * by tracking the last spoken message.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** Guard for server-side rendering (no window available). */
const hasWindow = typeof window !== "undefined";

/** Track the last message spoken so identical calls don't repeat on re-render. */
let lastSpoken = "";
let lastSpokenAt = 0;

/** Speech settings from user preferences. */
export interface SpeechSettings {
  enabled: boolean;
  speed: number;
  pitch: number;
  volume: number;
}

const DEFAULT_SETTINGS: SpeechSettings = { enabled: true, speed: 1, pitch: 1, volume: 1 };

const speechListeners = new Set<() => void>();

function notifySpeechListeners() {
  for (const listener of speechListeners) {
    listener();
  }
}

function subscribeSpeechSettings(callback: () => void) {
  speechListeners.add(callback);
  return () => {
    speechListeners.delete(callback);
  };
}

let cachedSettingsString = "";
let cachedSettings: SpeechSettings = DEFAULT_SETTINGS;

/** Load speech settings from localStorage. */
export function loadSpeechSettings(): SpeechSettings {
  if (!hasWindow) return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem("fairhire-speech-settings") || "";
    if (raw !== cachedSettingsString) {
      cachedSettingsString = raw;
      cachedSettings = raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    }
  } catch {
    cachedSettings = { ...DEFAULT_SETTINGS };
  }
  return cachedSettings;
}

/** Save speech settings to localStorage. */
export function saveSpeechSettings(settings: SpeechSettings): void {
  if (!hasWindow) return;
  try {
    const str = JSON.stringify(settings);
    cachedSettingsString = str;
    cachedSettings = settings;
    localStorage.setItem("fairhire-speech-settings", str);
    notifySpeechListeners();
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Core speech synthesis function. No-op on the server.
 */
export function speak(text: string, settings?: Partial<SpeechSettings>): void {
  if (!hasWindow || !text.trim()) return;
  if (!("speechSynthesis" in window)) return;

  const prefs = { ...DEFAULT_SETTINGS, ...loadSpeechSettings(), ...settings };
  if (!prefs.enabled) return;

  // Deduplicate: skip the exact same message within a short window.
  const now = Date.now();
  if (text === lastSpoken && now - lastSpokenAt < 3000) return;
  lastSpoken = text;
  lastSpokenAt = now;

  try {
    // Cancel any ongoing speech first to avoid overlap.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = prefs.speed;
    utterance.pitch = prefs.pitch;
    utterance.volume = prefs.volume;

    utterance.onend = () => {
      lastSpoken = "";
    };
    utterance.onerror = () => {
      lastSpoken = "";
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    // Fail silently if browser speechSynthesis is unavailable or throws
  }
}

/** Stop current speech. */
export function stopSpeech(): void {
  if (!hasWindow || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Fail silently
  }
  lastSpoken = "";
}

/** Pause current speech. */
export function pauseSpeech(): void {
  if (!hasWindow || !("speechSynthesis" in window)) return;
  try {
    if (window.speechSynthesis.speaking) window.speechSynthesis.pause();
  } catch {
    // Fail silently
  }
}

/** Resume paused speech. */
export function resumeSpeech(): void {
  if (!hasWindow || !("speechSynthesis" in window)) return;
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
  } catch {
    // Fail silently
  }
}

/** Check if currently speaking. */
export function isSpeakingNow(): boolean {
  if (!hasWindow || !("speechSynthesis" in window)) return false;
  try {
    return window.speechSynthesis.speaking;
  } catch {
    return false;
  }
}

/**
 * React hook exposing speech controls plus reactive persistence state.
 */
export function useSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!hasWindow || !("speechSynthesis" in window)) return;
    const update = () => {
      try {
        setIsSpeaking(window.speechSynthesis.speaking);
      } catch {
        setIsSpeaking(false);
      }
    };
    const id = window.setInterval(update, 400);
    return () => window.clearInterval(id);
  }, []);

  const speakMessage = useCallback((text: string) => {
    const current = loadSpeechSettings();
    if (!current.enabled) return;
    speak(text, current);
  }, []);

  const stop = useCallback(() => {
    stopSpeech();
    setIsSpeaking(false);
  }, []);

  const pause = useCallback(() => {
    pauseSpeech();
  }, []);

  const resume = useCallback(() => {
    resumeSpeech();
  }, []);

  return { speak: speakMessage, stop, pause, resume, isSpeaking };
}

/**
 * React hook for reactive speech settings (persisted in localStorage).
 * Uses useSyncExternalStore with deterministic server snapshot to avoid hydration mismatches.
 */
export function useSpeechSettings() {
  const settings = useSyncExternalStore(
    subscribeSpeechSettings,
    loadSpeechSettings,
    () => DEFAULT_SETTINGS
  );

  const update = useCallback((next: Partial<SpeechSettings>) => {
    const current = loadSpeechSettings();
    const merged = { ...current, ...next };
    saveSpeechSettings(merged);
  }, []);

  const toggle = useCallback(() => {
    const current = loadSpeechSettings();
    saveSpeechSettings({ ...current, enabled: !current.enabled });
  }, []);

  const setSpeed = useCallback(
    (speed: number) => {
      const current = loadSpeechSettings();
      saveSpeechSettings({ ...current, speed: Math.max(0.1, Math.min(2, speed)) });
    },
    []
  );

  const setPitch = useCallback(
    (pitch: number) => {
      const current = loadSpeechSettings();
      saveSpeechSettings({ ...current, pitch: Math.max(0.1, Math.min(2, pitch)) });
    },
    []
  );

  const setVolume = useCallback(
    (volume: number) => {
      const current = loadSpeechSettings();
      saveSpeechSettings({ ...current, volume: Math.max(0, Math.min(1, volume)) });
    },
    []
  );

  return {
    enabled: settings.enabled,
    speed: settings.speed,
    pitch: settings.pitch,
    volume: settings.volume,
    toggle,
    setSpeed,
    setPitch,
    setVolume,
  };
}