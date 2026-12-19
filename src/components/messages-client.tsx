"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { Avatar, EmptyState, ErrorMessage, TextInput } from "@/components/ui";

export type Conversation = {
  user: { id: string; name: string; avatarUrl: string | null };
  lastMessage: { body: string; createdAt: string; fromMe: boolean };
  unreadCount: number;
};

export type DmItem = {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
};

export function MessagesClient({
  meId,
  conversations,
  activeUser,
  initialMessages,
  activeError,
}: {
  meId: string;
  conversations: Conversation[];
  activeUser: { id: string; name: string; avatarUrl: string | null; city: string | null; state: string | null } | null;
  initialMessages: DmItem[];
  activeError: string;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState(activeError);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!activeUser) return;
    try {
      const response = await fetch(`/api/messages/${activeUser.id}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { messages?: DmItem[] };
      if (response.ok && Array.isArray(data.messages)) setMessages(data.messages);
    } catch {
      // transient, retry on next poll
    }
  }, [activeUser]);

  useEffect(() => {
    if (!activeUser) return;
    const timer = window.setInterval(load, 6000);
    return () => window.clearInterval(timer);
  }, [activeUser, load]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, activeUser?.id]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeUser || !body.trim()) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/messages/${activeUser.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: DmItem };
      if (!response.ok || !data.message) {
        setError(data.error ?? "Unable to send message");
        return;
      }
      setMessages((current) =>
        current.some((item) => item.id === data.message!.id) ? current : [...current, data.message!],
      );
      setBody("");
      router.refresh();
    } catch {
      setError("Unable to send message. Check your connection.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <aside className={`space-y-2 ${activeUser ? "hidden lg:block" : "block"}`}>
        {conversations.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">No conversations yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Find a player you met at the park or a friend and send them a message.
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
              <Link href="/friends" className="text-blue-600 hover:underline">Friends</Link>
              <Link href="/players" className="text-blue-600 hover:underline">Player directory</Link>
            </div>
          </div>
        ) : (
          conversations.map((conversation) => {
            const active = conversation.user.id === activeUser?.id;
            return (
              <Link
                key={conversation.user.id}
                href={`/messages?with=${conversation.user.id}`}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 shadow-sm transition ${
                  active ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-200"
                }`}
              >
                <Avatar name={conversation.user.name} src={conversation.user.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">{conversation.user.name}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {new Date(conversation.lastMessage.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {conversation.lastMessage.fromMe ? "You: " : ""}
                    {conversation.lastMessage.body}
                  </p>
                </div>
                {conversation.unreadCount > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">
                    {conversation.unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })
        )}
      </aside>

      <section className={`min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm ${activeUser ? "block" : "hidden lg:flex lg:items-center lg:justify-center"}`}>
        {!activeUser ? (
          <div className="p-8">
            <EmptyState
              title="Pick a conversation"
              description="Choose someone on the left, or start a new message from a player's profile."
            />
          </div>
        ) : (
          <div className="flex h-[70vh] min-h-[420px] flex-col">
            <div className="flex items-center gap-3 border-b border-slate-100 p-4">
              <Link href="/messages" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Back to conversations">
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Avatar name={activeUser.name} src={activeUser.avatarUrl} size="sm" />
              <div className="min-w-0">
                <Link href={`/players/${activeUser.id}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-600">
                  {activeUser.name}
                </Link>
                <p className="truncate text-xs text-slate-500">
                  {activeUser.city && activeUser.state ? `${activeUser.city}, ${activeUser.state}` : "PlayUp player"}
                </p>
              </div>
            </div>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Say hi and coordinate your next game.</p>
              ) : (
                messages.map((message) => {
                  const mine = message.senderId === meId;
                  return (
                    <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                          mine ? "rounded-br-sm bg-blue-600 text-white" : "rounded-bl-sm bg-white text-slate-800"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p className={`mt-1 text-[10px] ${mine ? "text-blue-100" : "text-slate-400"}`}>
                          {new Date(message.createdAt).toLocaleString("en-US", {
                            timeZone: "America/Chicago",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={send} className="border-t border-slate-100 p-3">
              <ErrorMessage message={error} />
              <div className="mt-1 flex gap-2">
                <TextInput
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder={`Message ${activeUser.name.split(" ")[0]}...`}
                  aria-label="Message text"
                  maxLength={1000}
                  className="flex-1"
                />
                <button
                  type="submit"
                  disabled={sending || !body.trim()}
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span className="sr-only">Send</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
