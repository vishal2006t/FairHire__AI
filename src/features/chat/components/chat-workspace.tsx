"use client";

import { MessageSquarePlus, SendHorizontal, Trash2 } from "lucide-react";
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

/** Lightweight markdown renderer (headings, lists, bold, inline code, code blocks). */
function renderMarkdown(content: string) {
  const blocks = content.split(/```/);
  return blocks.map((block, index) => {
    if (index % 2 === 1) {
      return (
        <pre key={index} className="scroll-thin my-2 overflow-x-auto rounded-xl bg-[var(--surface-muted)] p-3 text-xs">
          <code>{block.replace(/^[a-z]*\n/i, "")}</code>
        </pre>
      );
    }
    return (
      <div key={index} className="space-y-1.5">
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
              return <p key={lineIndex} className="pt-1 font-semibold" dangerouslySetInnerHTML={{ __html: html.replace(/^#{1,6}\s/, "") }} />;
            }
            if (/^\s*[-*]\s/.test(line) || /^\s*\d+\.\s/.test(line)) {
              return <p key={lineIndex} className="pl-4 text-sm" dangerouslySetInnerHTML={{ __html: html }} />;
            }
            return <p key={lineIndex} className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
          })}
      </div>
    );
  });
}

export function ChatWorkspace({ initialChats }: { initialChats: ChatSummary[] }) {
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState<string | null>(initialChats[0]?.id ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiClient
      .get<{ messages: Message[] }>(`/api/chat/${activeId}`)
      .then((data) => setMessages(data.messages))
      .catch(() => toast.error("Could not load conversation"));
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
        ...(activeId ? { chatId: activeId } : {}),
      });
      setMessages(result.messages);
      setActiveId(result.chat.id);
      setChats((current) => (current.some((chat) => chat.id === result.chat.id) ? current : [result.chat, ...current]));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Message failed");
    } finally {
      setSending(false);
    }
  }

  async function removeChat(id: string) {
    try {
      await apiClient.del(`/api/chat/${id}`);
      setChats((current) => current.filter((chat) => chat.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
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
          <div className="flex items-end gap-2">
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
