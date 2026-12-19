"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Avatar, Badge, DangerButton, ErrorMessage, PrimaryButton, SecondaryButton, SelectInput, TextInput } from "@/components/ui";

export type RosterMember = {
  id: string;
  userId: string;
  role: string;
  status: string;
  name: string;
  avatarUrl: string | null;
};

export function TeamRoster({
  teamId,
  members,
  viewerId,
  isManager,
  viewerCanManage,
}: {
  teamId: string;
  members: RosterMember[];
  viewerId: string | null;
  isManager: boolean;
  viewerCanManage: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; name: string; avatarUrl?: string | null }>>([]);
  const [email, setEmail] = useState("");

  async function call(url: string, method: string, body?: unknown, key = "action") {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to update team");
        return false;
      }
      if (method !== "GET") router.refresh();
      return true;
    } catch {
      setError("Unable to update team. Check your connection.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function searchPlayers(value: string) {
    setQuery(value);
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    try {
      const response = await fetch(`/api/players?q=${encodeURIComponent(q)}`);
      const data = (await response.json().catch(() => ({}))) as { players?: Array<{ id: string; name: string; avatarUrl?: string | null }> };
      setResults(data.players ?? []);
    } catch {
      setResults([]);
    }
  }

  async function invite(userId?: string, inviteEmail?: string) {
    const ok = await call(
      `/api/teams/${teamId}/members`,
      "POST",
      userId ? { userId } : { email: inviteEmail },
      "invite",
    );
    if (ok) {
      setNotice("Invite sent.");
      setQuery("");
      setResults([]);
      setEmail("");
    }
  }

  const active = members.filter((member) => member.status === "ACTIVE");
  const invited = members.filter((member) => member.status === "INVITED");
  const myMembership = members.find((member) => member.userId === viewerId);
  const myPendingInvite = myMembership?.status === "INVITED";

  return (
    <div className="space-y-5">
      <ErrorMessage message={error} />
      {notice ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}

      {myPendingInvite ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-medium text-blue-900">You&apos;ve been invited to join this team.</p>
          <div className="flex gap-2">
            <PrimaryButton
              type="button"
              className="px-4 py-2 text-xs"
              disabled={Boolean(busy)}
              onClick={() => call(`/api/teams/${teamId}/members/${myMembership!.id}`, "PATCH", { action: "ACCEPT" }, "respond")}
            >
              Accept invite
            </PrimaryButton>
            <SecondaryButton
              type="button"
              className="px-4 py-2 text-xs"
              disabled={Boolean(busy)}
              onClick={() => call(`/api/teams/${teamId}/members/${myMembership!.id}`, "PATCH", { action: "DECLINE" }, "respond")}
            >
              Decline
            </SecondaryButton>
          </div>
        </div>
      ) : null}

      <div>
        <h2 className="text-lg font-semibold text-slate-900">Roster ({active.length})</h2>
        <div className="mt-3 space-y-2">
          {active.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2.5">
                <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                <div>
                  <Link href={`/players/${member.userId}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                    {member.name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {member.role === "CAPTAIN" ? "Captain" : member.role === "CO_CAPTAIN" ? "Co-captain" : "Member"}
                    {member.userId === viewerId ? " · you" : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {member.role === "CAPTAIN" ? <Badge tone="emerald">Captain</Badge> : null}
                {isManager && member.role !== "CAPTAIN" ? (
                  <SelectInput
                    aria-label={`Role for ${member.name}`}
                    className="w-36 py-1.5 text-xs"
                    value={member.role}
                    disabled={Boolean(busy)}
                    onChange={(event) =>
                      call(`/api/teams/${teamId}/members/${member.id}`, "PATCH", { action: "ROLE", role: event.target.value }, `role-${member.id}`)
                    }
                  >
                    <option value="MEMBER">Member</option>
                    <option value="CO_CAPTAIN">Co-captain</option>
                  </SelectInput>
                ) : null}
                {member.userId === viewerId && member.role !== "CAPTAIN" ? (
                  <DangerButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => call(`/api/teams/${teamId}/members/${member.id}`, "DELETE", undefined, `remove-${member.id}`)}
                  >
                    Leave team
                  </DangerButton>
                ) : null}
                {isManager && member.userId !== viewerId && member.role !== "CAPTAIN" ? (
                  <DangerButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => call(`/api/teams/${teamId}/members/${member.id}`, "DELETE", undefined, `remove-${member.id}`)}
                  >
                    Remove
                  </DangerButton>
                ) : null}
              </div>
            </div>
          ))}
          {active.length === 0 ? <p className="text-sm text-slate-500">No active members yet.</p> : null}
        </div>
      </div>

      {isManager && invited.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Pending invites ({invited.length})</h3>
          <div className="mt-2 space-y-2">
            {invited.map((member) => (
              <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                  <span className="text-sm text-slate-700">{member.name}</span>
                  <Badge tone="amber">Invited</Badge>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => call(`/api/teams/${teamId}/members/${member.id}`, "DELETE", undefined, `cancel-${member.id}`)}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600"
                >
                  Cancel invite
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isManager ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <UserPlus className="h-4 w-4 text-blue-600" /> Invite players
          </p>
          <div className="mt-3 space-y-3">
            <TextInput
              value={query}
              onChange={(event) => searchPlayers(event.target.value)}
              placeholder="Search public players by name or city..."
              aria-label="Search players to invite to the team"
            />
            {results.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {results.map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    disabled={Boolean(busy) || active.some((m) => m.userId === player.id)}
                    onClick={() => invite(player.id)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 hover:border-blue-300 disabled:opacity-50"
                  >
                    <Avatar name={player.name} src={player.avatarUrl} size="sm" />
                    <span className="truncate">{player.name}</span>
                    {active.some((m) => m.userId === player.id) ? <span className="ml-auto text-[10px] text-slate-400">On team</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <TextInput
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Invite by account email"
                aria-label="Invite by email"
                className="flex-1"
              />
              <PrimaryButton type="button" disabled={Boolean(busy) || !email.trim()} onClick={() => invite(undefined, email.trim())}>
                Invite by email
              </PrimaryButton>
            </div>
          </div>
        </div>
      ) : !viewerCanManage && !myMembership ? (
        <p className="text-xs text-slate-500">
          Anyone can join an open team. Captains and co-captains with PlayUp Pro can invite players and manage the roster.
        </p>
      ) : null}
    </div>
  );
}

export function DisbandTeamButton({ teamId }: { teamId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="text-right">
      <DangerButton
        type="button"
        className="px-4 py-2 text-xs"
        disabled={busy}
        onClick={async () => {
          if (!window.confirm("Disband this team? This removes all members and cannot be undone.")) return;
          setBusy(true);
          setError("");
          try {
            const response = await fetch(`/api/teams/${teamId}`, { method: "DELETE" });
            const data = (await response.json().catch(() => ({}))) as { error?: string };
            if (!response.ok) {
              setError(data.error ?? "Unable to disband team");
              return;
            }
            router.push("/teams");
            router.refresh();
          } catch {
            setError("Unable to disband team. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Disbanding..." : "Disband team"}
      </DangerButton>
      <ErrorMessage message={error} />
    </div>
  );
}
