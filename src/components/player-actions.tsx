"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, MessageSquare, UserPlus } from "lucide-react";
import { ErrorMessage, PrimaryButton, SecondaryButton } from "@/components/ui";

export function PlayerActions({
  playerId,
  friendship,
}: {
  playerId: string;
  friendship: { id: string; status: string; requesterId: string } | null;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const status = friendship?.status;
  const isIncoming = status === "PENDING";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {!friendship || status === "DECLINED" ? (
          <PrimaryButton
            type="button"
            disabled={busy}
            onClick={() => request("/api/friends", "POST", { userId: playerId })}
          >
            <UserPlus className="h-4 w-4" /> Add friend
          </PrimaryButton>
        ) : null}
        {isIncoming ? (
          <>
            <PrimaryButton
              type="button"
              disabled={busy}
              onClick={() => request(`/api/friends/${friendship?.id ?? ""}`, "PATCH", { action: "ACCEPT" })}
            >
              Accept friend request
            </PrimaryButton>
            <SecondaryButton
              type="button"
              disabled={busy}
              onClick={() => request(`/api/friends/${friendship?.id ?? ""}`, "PATCH", { action: "DECLINE" })}
            >
              Decline
            </SecondaryButton>
          </>
        ) : null}
        {status === "PENDING" && !isIncoming ? (
          <SecondaryButton
            type="button"
            disabled={busy}
            onClick={() => request(`/api/friends/${friendship?.id ?? ""}`, "DELETE")}
          >
            Cancel request
          </SecondaryButton>
        ) : null}
        {status === "ACCEPTED" ? (
          <>
            <Link
              href={`/messages?with=${playerId}`}
              className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <MessageSquare className="h-4 w-4" /> Message
            </Link>
            <SecondaryButton
              type="button"
              disabled={busy}
              onClick={() => request(`/api/friends/${friendship?.id ?? ""}`, "DELETE")}
            >
              Remove friend
            </SecondaryButton>
          </>
        ) : null}
      </div>
      {status !== "ACCEPTED" ? (
        <Link
          href={`/messages?with=${playerId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
        >
          <MessageSquare className="h-4 w-4" /> Send a message
        </Link>
      ) : null}
      <ErrorMessage message={error} />
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (window.confirm("Block this player? They won't be able to message, invite, or find you.")) {
            void request("/api/blocks", "POST", { userId: playerId });
          }
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600"
      >
        <Ban className="h-3.5 w-3.5" /> Block player
      </button>
    </div>
  );
}
