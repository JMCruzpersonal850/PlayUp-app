"use client";

import { Send } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Avatar, ErrorMessage, PrimaryButton, TextInput } from "@/components/ui";

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  user: { id?: string; name: string; avatarUrl?: string | null };
};

export function ChatPanel({
  endpoint,
  initialMessages,
  canSend = true,
  placeholder = "Write a message...",
  emptyText = "No messages yet. Start the conversation.",
}: {
  endpoint: string;
  initialMessages: ChatMessage[];
  canSend?: boolean;
  placeholder?: string;
  emptyText?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json().catch(() => ({}))) as { messages?: ChatMessage[] };
      if (Array.isArray(data.messages)) setMessages(data.messages);
    } catch {
      // transient network error; next poll retries
    }
  }, [endpoint]);

  useEffect(() => {
    const timer = window.setInterval(load, 8000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: ChatMessage;
      };
      if (!response.ok || !data.message) {
        setError(data.error ?? "Unable to send message");
        return;
      }
      setMessages((current) =>
        current.some((item) => item.id === data.message!.id)
          ? current
          : [...current, data.message!],
      );
      setBody("");
    } catch {
      setError("Unable to send message. Check your connection.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={listRef}
        className="max-h-96 min-h-40 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3"
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{emptyText}</p>
        ) : (
          messages.map((message) => (
            <div key={message.id} className="flex items-start gap-2.5">
              <Avatar name={message.user.name} src={message.user.avatarUrl} size="sm" />
              <div className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 shadow-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">{message.user.name}</span>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {new Date(message.createdAt).toLocaleString("en-US", {
                      timeZone: "America/Chicago",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700">
                  {message.body}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
      {canSend ? (
        <form onSubmit={submit} className="flex gap-2">
          <TextInput
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            maxLength={1000}
            className="flex-1"
          />
          <PrimaryButton type="submit" disabled={sending || !body.trim()} className="px-4">
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{sending ? "Sending" : "Send"}</span>
          </PrimaryButton>
        </form>
      ) : (
        <p className="text-xs text-slate-500">Join this game or team to take part in the chat.</p>
      )}
      <ErrorMessage message={error} />
    </div>
  );
}
