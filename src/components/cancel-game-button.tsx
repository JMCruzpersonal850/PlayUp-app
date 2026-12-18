"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CancelGameButton({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function cancelGame() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/games/${gameId}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to cancel game");
      }

      router.push("/dashboard");
      router.refresh();
    } catch (cancelError) {
      setError(
        cancelError instanceof Error ? cancelError.message : "Unable to cancel game",
      );
      setLoading(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex w-full items-center justify-center rounded-full border border-rose-400/20 px-5 py-3 text-sm font-medium text-rose-300 transition hover:border-rose-400/40 hover:bg-rose-500/10"
      >
        Cancel game
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4">
      <p className="text-sm text-rose-100">
        Cancel this game? It will be removed for everyone who joined.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={cancelGame}
          disabled={loading}
          className="flex-1 rounded-full bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Cancelling..." : "Yes, cancel game"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={loading}
          className="flex-1 rounded-full border border-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:border-white/20 hover:bg-white/5 disabled:opacity-60"
        >
          Keep game
        </button>
      </div>
      {error ? <p className="text-sm text-rose-200">{error}</p> : null}
    </div>
  );
}
