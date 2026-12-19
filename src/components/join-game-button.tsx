"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui";

type JoinGameButtonProps = {
  gameId: string;
  isJoined: boolean;
  isHost: boolean;
  isFull: boolean;
  isWaitlisted?: boolean;
  closed?: boolean;
};

export function JoinGameButton({
  gameId,
  isJoined,
  isHost,
  isFull,
  isWaitlisted = false,
  closed = false,
}: JoinGameButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inGame = isJoined || isWaitlisted;

  async function handleClick() {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/games/${gameId}/join`, {
        method: inGame ? "DELETE" : "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        waitlisted?: boolean;
        promoted?: { name: string } | null;
      };
      setLoading(false);

      if (!response.ok) {
        setError(data.error ?? "Unable to update RSVP");
        return;
      }

      if (data.waitlisted) {
        setNotice("The game is full, so you're on the waiting list. We'll promote you automatically when a spot opens.");
      } else if (data.promoted) {
        setNotice(`${data.promoted.name} was promoted from the waiting list.`);
      }
      router.refresh();
    } catch {
      setError("Unable to update RSVP. Check your connection and try again.");
      setLoading(false);
    }
  }

  if (isHost) {
    return (
      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-800">
        You are hosting this game
      </p>
    );
  }

  if (closed) {
    return (
      <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
        Registration is closed for this game.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {isJoined ? (
        <SecondaryButton onClick={handleClick} disabled={loading} className="w-full">
          {loading ? "Updating..." : "Leave game"}
        </SecondaryButton>
      ) : isWaitlisted ? (
        <SecondaryButton onClick={handleClick} disabled={loading} className="w-full">
          {loading ? "Updating..." : "Leave waiting list"}
        </SecondaryButton>
      ) : (
        <PrimaryButton onClick={handleClick} disabled={loading} className="w-full py-3">
          {loading ? "Joining..." : isFull ? "Join waiting list" : "Join game"}
        </PrimaryButton>
      )}
      {notice ? <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800">{notice}</p> : null}
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
