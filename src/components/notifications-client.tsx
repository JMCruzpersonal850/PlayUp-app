"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { Badge, EmptyState, ErrorMessage, PrimaryButton, SecondaryButton } from "@/components/ui";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

const TONES: Record<string, "blue" | "emerald" | "amber" | "rose" | "slate"> = {
  GAME_REMINDER: "amber",
  GAME_CHANGE: "amber",
  GAME_CANCELLED: "rose",
  WAITLIST_PROMOTED: "emerald",
  WAITLIST_OPENING: "emerald",
  RESULTS_PUBLISHED: "emerald",
  FRIEND_REQUEST: "blue",
  FRIEND_ACCEPTED: "blue",
  TEAM_INVITE: "blue",
  GAME_INVITE: "blue",
  MESSAGE: "blue",
  NEARBY_GAME: "blue",
  REPORT_UPDATE: "rose",
};

export function NotificationsClient({ initial }: { initial: NotificationItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const unread = items.filter((item) => !item.readAt).length;

  async function markAll() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    setBusy(false);
    if (!response.ok) {
      setError("Unable to mark notifications as read.");
      return;
    }
    const now = new Date().toISOString();
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now })));
    router.refresh();
  }

  async function open(item: NotificationItem) {
    if (!item.readAt) {
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)),
      );
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => null);
      router.refresh();
    }
  }

  async function clearRead() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/notifications", { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      setError("Unable to clear read notifications.");
      return;
    }
    setItems((current) => current.filter((item) => !item.readAt));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">Notifications</h2>
          <Badge tone={unread > 0 ? "blue" : "slate"}>{unread} unread</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton type="button" className="px-4 py-2 text-xs" onClick={markAll} disabled={busy || unread === 0}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </SecondaryButton>
          <SecondaryButton
            type="button"
            className="px-4 py-2 text-xs"
            onClick={clearRead}
            disabled={busy || items.every((item) => !item.readAt)}
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear read
          </SecondaryButton>
        </div>
      </div>

      <ErrorMessage message={error} />

      {items.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="Invites, game reminders, waitlist openings, and messages will show up here."
          action={
            <Link href="/games" className="inline-flex rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Find a game
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const inner = (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONES[item.type] ?? "slate"}>{item.type.replaceAll("_", " ").toLowerCase()}</Badge>
                  {!item.readAt ? <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" /> : null}
                  <span className="ml-auto text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleString("en-US", {
                      timeZone: "America/Chicago",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className={`mt-2 text-sm font-semibold ${item.readAt ? "text-slate-700" : "text-slate-900"}`}>
                  {item.title}
                </p>
                <p className="mt-0.5 text-sm text-slate-600">{item.body}</p>
                {item.link ? <span className="mt-2 inline-flex text-xs font-semibold text-blue-600">Open →</span> : null}
              </>
            );
            return (
              <li
                key={item.id}
                className={`rounded-2xl border p-4 shadow-sm transition ${
                  item.readAt ? "border-slate-200 bg-white" : "border-blue-200 bg-blue-50/50"
                }`}
              >
                {item.link ? (
                  <Link href={item.link} onClick={() => void open(item)} className="block">
                    {inner}
                  </Link>
                ) : (
                  <button type="button" onClick={() => void open(item)} className="block w-full text-left">
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-slate-500">
        Email delivery is used for game changes and invites when configured. Push notifications require browser
        permission and VAPID keys.
      </p>
    </div>
  );
}
