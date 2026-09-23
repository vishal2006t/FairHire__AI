"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export interface UseSpeechRecognitionOptions {
  onTranscript?: (transcript: string) => void;
  onError?: (error: string) => void;
  continuous?: boolean;
}

function subscribeDummy() {
  return () => {};
}

function checkSpeechRecognitionSupport(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition
  );
}

export function useSpeechRecognition({
  onTranscript,
  onError,
  continuous = true,
}: UseSpeechRecognitionOptions = {}) {
  const isSupported = useSyncExternalStore(
    subscribeDummy,
    checkSpeechRecognitionSupport,
    () => false
  );

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      null;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = continuous;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
        if (onTranscript) {
          onTranscript(currentTranscript);
        }
      };

      recognition.onerror = (event: any) => {
        let msg = "Speech recognition error.";
        if (event.error === "not-allowed") {
          msg = "Microphone permission was denied. You can continue by typing your answer.";
        } else if (event.error === "no-speech") {
          msg = "No speech was detected. Please try speaking again.";
        } else if (event.error === "network") {
          msg = "Network error during speech recognition.";
        }
        setError(msg);
        setIsListening(false);
        if (onError) onError(msg);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore error during cleanup
        }
      }
    };
  }, [continuous, onError, onTranscript]);

  const startListening = useCallback(() => {
    setError(null);
    if (!recognitionRef.current) {
      setError("Voice input is not supported in this browser. Please use manual typing.");
      return;
    }
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch {
      // Already running or other error
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript("");
  }, []);

  return {
    isListening,
    transcript,
    isSupported,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
