"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, ErrorMessage, Notice, PrimaryButton, SecondaryButton, TextInput } from "@/components/ui";

type PlayerOption = { id: string; name: string; avatarUrl?: string | null };

export function InvitePlayers({
  gameId,
  friends,
}: {
  gameId: string;
  friends: PlayerOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlayerOption[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/players?q=${encodeURIComponent(q)}`);
        const data = (await response.json().catch(() => ({}))) as { players?: PlayerOption[] };
        setResults((data.players ?? []).slice(0, 8));
      } catch {
        setResults([]);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const options = [...friends, ...(query.trim().length >= 2 ? results : [])].filter(
    (player, index, all) => all.findIndex((item) => item.id === player.id) === index,
  );

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function invite() {
    if (selected.length === 0 && !email.trim()) {
      setError("Pick at least one player or enter an email.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/games/${gameId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: selected, email: email.trim() || undefined }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        invites?: Array<{ userId: string; status: string }>;
      };
      if (!response.ok) {
        setError(data.error ?? "Unable to send invites");
        return;
      }
      const invited = data.invites?.filter((item) => item.status === "INVITED").length ?? 0;
      const already = data.invites?.filter((item) => item.status === "ALREADY_IN_GAME").length ?? 0;
      setNotice(
        `${invited} invite${invited === 1 ? "" : "s"} sent.${already ? ` ${already} already in the game.` : ""}${
          email.trim() && !data.invites?.some((i) => i.status === "INVITED" && i.userId)
            ? " If that email belongs to a PlayUp player, they'll be invited too."
            : ""
        }`,
      );
      setSelected([]);
      setEmail("");
      router.refresh();
    } catch {
      setError("Unable to send invites. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <TextInput
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search players by name or city..."
        aria-label="Search players to invite"
      />
      {options.length > 0 ? (
        <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
          {options.map((player) => {
            const active = selected.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => toggle(player.id)}
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                  active
                    ? "border-blue-500 bg-blue-50 text-blue-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                }`}
              >
                <Avatar name={player.name} src={player.avatarUrl} size="sm" />
                <span className="truncate font-medium">{player.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {friends.length > 0
            ? "Pick a friend or search for another player."
            : "Search for players or invite by email."}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <TextInput
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Invite by email (optional)"
          aria-label="Invite by email"
          className="flex-1"
        />
        <PrimaryButton type="button" onClick={invite} disabled={loading}>
          {loading ? "Sending..." : `Send invite${selected.length ? ` (${selected.length})` : ""}`}
        </PrimaryButton>
      </div>
      <ErrorMessage message={error} />
      {notice ? <Notice tone="emerald">{notice}</Notice> : null}
    </div>
  );
}

export function InviteActions({ inviteId, gameId }: { inviteId: string; gameId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  async function respond(action: "ACCEPT" | "DECLINE") {
    setLoading(action);
    setError("");
    try {
      const response = await fetch(`/api/invites/${inviteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to answer invite");
        return;
      }
      if (action === "ACCEPT") router.push(`/games/${gameId}`);
      router.refresh();
    } catch {
      setError("Unable to answer invite. Try again.");
    } finally {
      setLoading("");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <PrimaryButton type="button" onClick={() => respond("ACCEPT")} disabled={Boolean(loading)} className="px-4 py-2 text-xs">
          {loading === "ACCEPT" ? "Joining..." : "Accept"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={() => respond("DECLINE")} disabled={Boolean(loading)} className="px-4 py-2 text-xs">
          {loading === "DECLINE" ? "Declining..." : "Decline"}
        </SecondaryButton>
      </div>
      <ErrorMessage message={error} />
    </div>
  );
}
