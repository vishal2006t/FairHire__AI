"use client";

import { MessageSquarePlus, Mic, MicOff, SendHorizontal, Square, Trash2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { cn, formatRelative } from "@/lib/utils";

interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}

interface Message {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: string;
}

const SUGGESTIONS = [
  "How is my FairHire score calculated?",
  "Give me an 8-week DSA plan for product company interviews",
  "How do I make my resume ATS-proof?",
  "What does the hiring pipeline look like at large product companies?",
];

/* ------------------------------------------------------------------ voice */

// Minimal typing for the browser Web Speech API (not in the default lib types).
interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function speechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Highlight active speech synthesis voices (IST / en-IN preferred). */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith("en-in")) ??
    voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ??
    voices[0] ??
    null
  );
}

/** Lightweight markdown renderer (headings, lists, bold, inline code, code blocks). */
function renderMarkdown(content: string) {
  const blocks = content.split(/```/);
  return blocks.map((block, index) => {
    if (index % 2 === 1) {
      return (
        <pre key={`md-code-${index}`} className="scroll-thin my-2 overflow-x-auto rounded-xl bg-[var(--surface-muted)] p-3 text-xs">
          <code>{block.replace(/^[a-z]*\n/i, "")}</code>
        </pre>
      );
    }
    return (
      <div key={`md-block-${index}`} className="space-y-1.5">
        {block
          .split("\n")
          .filter((line) => line.trim().length > 0)
          .map((line, lineIndex) => {
            const html = line
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
              .replace(/`(.+?)`/g, '<code class="rounded bg-[var(--surface-muted)] px-1 py-0.5 text-[12px]">$1</code>');
            if (/^#{1,6}\s/.test(line)) {
              return <p key={`h-${index}-${lineIndex}`} className="pt-1 font-semibold" dangerouslySetInnerHTML={{ __html: html.replace(/^#{1,6}\s/, "") }} />;
            }
            if (/^\s*[-*]\s/.test(line) || /^\s*\d+\.\s/.test(line)) {
              return <p key={`li-${index}-${lineIndex}`} className="pl-4 text-sm" dangerouslySetInnerHTML={{ __html: html }} />;
            }
            return <p key={`p-${index}-${lineIndex}`} className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
          })}
      </div>
    );
  });
}

export function ChatWorkspace({ initialChats, userName }: { initialChats: ChatSummary[]; userName?: string }) {
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState<string | null>(initialChats[0]?.id ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speakReplyRef = useRef(false);
  const skipFetchChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeId || activeId === "null" || activeId === "undefined") {
      return;
    }

    if (skipFetchChatIdRef.current === activeId) {
      skipFetchChatIdRef.current = null;
      return;
    }

    let isMounted = true;
    apiClient
      .get<{ messages: Message[] }>(`/api/chat/${activeId}`)
      .then((data) => {
        if (isMounted) setMessages(data.messages);
      })
      .catch(() => {
        if (isMounted) toast.error("Could not load conversation");
      });

    return () => {
      isMounted = false;
    };
  }, [activeId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const message = text.trim();
    if (!message) return;
    setSending(true);
    setInput("");
    setMessages((current) => [
      ...current,
      { id: `temp-${Date.now()}`, role: "USER", content: message, createdAt: new Date().toISOString() },
    ]);
    try {
      const result = await apiClient.post<{ chat: ChatSummary; messages: Message[] }>("/api/chat/message", {
        message,
        ...(activeId && activeId !== "null" && activeId !== "undefined" ? { chatId: activeId } : {}),
      });
      skipFetchChatIdRef.current = result.chat.id;
      setMessages(result.messages);
      setActiveId(result.chat.id);
      setChats((current) => (current.some((chat) => chat.id === result.chat.id) ? current : [result.chat, ...current]));
      // Speak the AI reply automatically when voice is enabled (respects the
      // persisted ON/OFF setting and dedup logic in the speech utility).
      if (result.messages.length) {
        const last = result.messages[result.messages.length - 1];
        if (last && last.role === "ASSISTANT") void speakReply(last.content);
      }
      speakReplyRef.current = false;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Message failed");
    } finally {
      setSending(false);
    }
  }

  function startListening() {
    const Ctor = speechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Voice input is not supported in this browser. Use Chrome or Edge for speech-to-text.");
      return;
    }
    stopSpeaking();
    setVoiceError(null);
    setInterim("");
    const recognition = new Ctor();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i]?.[0]?.transcript ?? "";
      }
      setInterim(transcript);
      const last = event.results[event.resultIndex];
      if (last?.isFinal) {
        const final = last[0]?.transcript.trim() ?? "";
        if (final) {
          speakReplyRef.current = true;
          setInput(final);
        }
        recognition.stop();
      }
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceError("Microphone permission was denied. Please allow microphone access and try again.");
      } else if (event.error === "no-speech") {
        setVoiceError("No speech detected. Please try again.");
      } else {
        setVoiceError(`Voice input error: ${event.error}.`);
      }
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError("Could not start the microphone. Please try again.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }

  /**
   * Speak an assistant reply through the shared speech utility.
   * Respects the persisted voice ON/OFF preference from localStorage.
   */
  function speakReply(text: string) {
    try {
      const settings = JSON.parse(localStorage.getItem("fairhire-speech-settings") ?? "{}");
      if (settings.enabled === false) return;
    } catch {
      // No stored preference - default to speaking.
    }
    speak(text);
  }

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const plain = text.replace(/[*#`>_~-]/g, "").replace(/\s+/g, " ").trim();
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel?.();
    setIsSpeaking(false);
  }

  async function removeChat(id: string) {
    try {
      await apiClient.del(`/api/chat/${id}`);
      const remaining = chats.filter((chat) => chat.id !== id);
      setChats(remaining);
      if (activeId === id) {
        const nextId = remaining[0]?.id ?? null;
        setActiveId(nextId);
        if (!nextId) {
          setMessages([]);
        }
      }
      toast.success("Conversation deleted");
    } catch {
      toast.error("Could not delete conversation");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <Card className="h-fit">
        <CardContent className="space-y-2 pt-5">
          <Button variant="gradient" className="w-full" onClick={() => { setActiveId(null); setMessages([]); }}>
            <MessageSquarePlus className="h-4 w-4" /> New conversation
          </Button>
          <div className="max-h-[420px] space-y-1 overflow-y-auto scroll-thin pt-2">
            {chats.map((chat) => (
              <div
                key={chat.id}
                className={cn(
                  "group flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition",
                  activeId === chat.id ? "bg-[color-mix(in_oklab,var(--primary)_12%,transparent)] text-[var(--primary)]" : "hover:bg-[var(--surface-muted)]",
                )}
              >
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setActiveId(chat.id)}>
                  <p className="truncate">{chat.title}</p>
                  <p className="text-[11px] text-[var(--muted-foreground)]">{formatRelative(chat.updatedAt)}</p>
                </button>
                <button type="button" onClick={() => removeChat(chat.id)} aria-label="Delete conversation" className="opacity-0 transition group-hover:opacity-100">
                  <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                </button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="flex h-[calc(100vh-190px)] min-h-[520px] flex-col">
        <div ref={scrollRef} className="scroll-thin flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <h3 className="text-lg font-semibold">Ask FairHire Assistant</h3>
              {userName ? (
                <>
                  <p className="max-w-md text-sm text-[var(--foreground)]">
                    {`Hi ${userName.split(" ")[0]}, welcome to FairHire. I'm ready to help you with your resume and career.`}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => speak(`Hi ${userName.split(" ")[0]}, welcome to FairHire. I'm ready to help you with your resume and career.`)}>
                    <Volume2 className="h-4 w-4" /> Speak welcome
                  </Button>
                </>
              ) : null}
              <p className="max-w-md text-sm text-[var(--muted-foreground)]">
                Resume strategy, ATS, DSA, system design, interview prep, company pipelines and career planning.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted-foreground)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div key={message.id} className={cn("flex", message.role === "USER" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3",
                    message.role === "USER" ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--surface-muted)]",
                  )}
                >
                  {message.role === "USER" ? <p className="text-sm">{message.content}</p> : renderMarkdown(message.content)}
                </div>
              </div>
            ))
          )}
          {sending ? (
            <div className="flex gap-1.5 px-2">
              {[0, 1, 2].map((dot) => (
                <span key={dot} className="h-2 w-2 animate-bounce rounded-full bg-[var(--muted-foreground)]" style={{ animationDelay: `${dot * 120}ms` }} />
              ))}
            </div>
          ) : null}
        </div>

        <div className="border-t border-[var(--border)] p-4">
          {(isListening || interim) ? (
            <div className="mb-2 flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--danger)]" />
              <span className="text-[var(--muted-foreground)]">Listening… {interim ? `“${interim}”` : "speak now"}</span>
            </div>
          ) : null}
          {isSpeaking ? (
            <div className="mb-2 flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs">
              <Volume2 className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span className="flex-1 text-[var(--muted-foreground)]">Speaking reply…</span>
              <button type="button" onClick={stopSpeaking} className="inline-flex items-center gap-1 text-[var(--danger)]">
                <Square className="h-3 w-3" /> Stop
              </button>
            </div>
          ) : null}
          {voiceError ? <p className="mb-2 text-xs text-[var(--danger)]">{voiceError}</p> : null}
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant={isListening ? "gradient" : "outline"}
              size="icon"
              onClick={isListening ? stopListening : startListening}
              aria-label={isListening ? "Stop listening" : "Voice input"}
              title={isListening ? "Stop listening" : "Voice input"}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Textarea
              className="min-h-[52px] flex-1"
              placeholder="Ask anything about resumes, interviews, DSA, system design or careers..."
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
            />
            <Button variant="gradient" size="icon" loading={sending} onClick={() => send(input)} aria-label="Send message">
              <SendHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
