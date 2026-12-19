"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageSquare, Search, UserPlus, UserX } from "lucide-react";
import { Avatar, Badge, Card, EmptyState, ErrorMessage, PrimaryButton, SecondaryButton, TextInput } from "@/components/ui";

export type FriendPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  state: string | null;
  favoriteSports: string[];
};

type RequestItem = { id: string; person: FriendPerson; createdAt: string };

export function FriendsClient({
  friends,
  incoming,
  outgoing,
  blocked,
}: {
  friends: RequestItem[];
  incoming: RequestItem[];
  outgoing: RequestItem[];
  blocked: FriendPerson[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FriendPerson[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/players?q=${encodeURIComponent(q)}`);
        const data = (await response.json().catch(() => ({}))) as { players?: Array<FriendPerson> };
        setResults(data.players ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function run(url: string, init: RequestInit, key: string, success?: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, init);
      const data = (await response.json().catch(() => ({}))) as { error?: string; accepted?: boolean };
      if (!response.ok) {
        setError(data.error ?? "Something went wrong");
        return false;
      }
      if (success) setNotice(success);
      if (data.accepted) setNotice("You're now friends.");
      setQuery("");
      setResults([]);
      router.refresh();
      return true;
    } catch {
      setError("Something went wrong. Check your connection.");
      return false;
    } finally {
      setBusy("");
    }
  }

  function addFriend(userId: string) {
    return run(
      "/api/friends",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      },
      `add-${userId}`,
      "Friend request sent.",
    );
  }

  function PersonRow({ person, children }: { person: FriendPerson; children?: React.ReactNode }) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={person.name} src={person.avatarUrl} />
          <div className="min-w-0">
            <Link href={`/players/${person.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
              {person.name}
            </Link>
            <p className="truncate text-xs text-slate-500">
              {[person.city && person.state ? `${person.city}, ${person.state}` : null, person.favoriteSports.slice(0, 3).join(", ")]
                .filter(Boolean)
                .join(" · ") || "PlayUp player"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    );
  }

  const visibleResults = query.trim().length >= 2 ? results : [];

  return (
    <div className="space-y-8">
      <ErrorMessage message={error} />
      {notice ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>
      ) : null}

      {incoming.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Friend requests ({incoming.length})</h2>
          <div className="space-y-2">
            {incoming.map((request) => (
              <PersonRow key={request.id} person={request.person}>
                <PrimaryButton
                  type="button"
                  className="px-4 py-2 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    run(`/api/friends/${request.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "ACCEPT" }),
                    }, `req-${request.id}`)
                  }
                >
                  Accept
                </PrimaryButton>
                <SecondaryButton
                  type="button"
                  className="px-4 py-2 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    run(`/api/friends/${request.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "DECLINE" }),
                    }, `req-${request.id}`)
                  }
                >
                  Decline
                </SecondaryButton>
              </PersonRow>
            ))}
          </div>
        </section>
      ) : null}

      {outgoing.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Sent requests ({outgoing.length})</h2>
          <div className="space-y-2">
            {outgoing.map((request) => (
              <PersonRow key={request.id} person={request.person}>
                <Badge tone="amber">Pending</Badge>
                <SecondaryButton
                  type="button"
                  className="px-4 py-2 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => run(`/api/friends/${request.id}`, { method: "DELETE" }, `cancel-${request.id}`, "Request cancelled.")}
                >
                  Cancel
                </SecondaryButton>
              </PersonRow>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Your friends ({friends.length})</h2>
        {friends.length > 0 ? (
          <div className="grid gap-2 lg:grid-cols-2">
            {friends.map((friend) => (
              <PersonRow key={friend.id} person={friend.person}>
                <Link
                  href={`/messages?with=${friend.person.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Message
                </Link>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => run(`/api/friends/${friend.id}`, { method: "DELETE" }, `remove-${friend.id}`, "Friend removed.")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600"
                >
                  <UserX className="h-3.5 w-3.5" /> Remove
                </button>
              </PersonRow>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No friends yet"
            description="Search for players below and send a friend request to start building your crew."
          />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Find players</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by player name, city, or bio..."
            className="pl-10"
            aria-label="Search players"
          />
        </div>
        <div className="mt-3 space-y-2">
          {searching ? <p className="text-sm text-slate-500">Searching...</p> : null}
          {!searching && query.trim().length >= 2 && visibleResults.length === 0 ? (
            <p className="text-sm text-slate-500">No public players match &quot;{query.trim()}&quot;.</p>
          ) : null}
          {visibleResults.map((person) => {
            const isFriend = friends.some((f) => f.person.id === person.id);
            const isPending = outgoing.some((f) => f.person.id === person.id) || incoming.some((f) => f.person.id === person.id);
            return (
              <PersonRow key={person.id} person={person}>
                {isFriend ? (
                  <Badge tone="emerald">Friends</Badge>
                ) : isPending ? (
                  <Badge tone="amber">Request pending</Badge>
                ) : (
                  <PrimaryButton
                    type="button"
                    className="px-4 py-2 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => addFriend(person.id)}
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Add friend
                  </PrimaryButton>
                )}
              </PersonRow>
            );
          })}
        </div>
      </section>

      {blocked.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Blocked players ({blocked.length})</h2>
          <p className="mb-3 text-sm text-slate-600">
            Blocked players can&apos;t message you, add you as a friend, or invite you to games.
          </p>
          <div className="space-y-2">
            {blocked.map((person) => (
              <PersonRow key={person.id} person={person}>
                <SecondaryButton
                  type="button"
                  className="px-4 py-2 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    run(`/api/blocks?userId=${person.id}`, { method: "DELETE" }, `unblock-${person.id}`, "Player unblocked.")
                  }
                >
                  Unblock
                </SecondaryButton>
              </PersonRow>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
