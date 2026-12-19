"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Avatar,
  Badge,
  DangerButton,
  ErrorMessage,
  FieldLabel,
  HostButton,
  Notice,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui";

export type ManageParticipant = {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  status: string;
  team: string | null;
  attendance: string;
  checkedInAt: string | null;
  isHost?: boolean;
};

export function HostManagePanel({
  gameId,
  status,
  scored,
  scoreLabel,
  scoreA,
  scoreB,
  winningSide,
  resultsPublishedAt,
  teamAName,
  teamBName,
  participants,
}: {
  gameId: string;
  status: string;
  scored: boolean;
  scoreLabel: string;
  scoreA: number | null;
  scoreB: number | null;
  winningSide: string | null;
  resultsPublishedAt: string | null;
  teamAName: string | null;
  teamBName: string | null;
  participants: ManageParticipant[];
}) {
  const router = useRouter();
  const [a, setA] = useState<string>(scoreA == null ? "" : String(scoreA));
  const [b, setB] = useState<string>(scoreB == null ? "" : String(scoreB));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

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
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        promoted?: { name: string } | null;
      };
      if (!response.ok) {
        setError(data.error ?? "Unable to update the game");
        return false;
      }
      if (data.promoted) setNotice(`${data.promoted.name} was promoted from the waiting list.`);
      router.refresh();
      return true;
    } catch {
      setError("Unable to update the game. Check your connection.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function manage(action: string, key: string) {
    const body: Record<string, unknown> = { action };
    if (["complete", "publish-results"].includes(action)) {
      if (scored) {
        if (a === "" || b === "") {
          setError(`Enter both ${scoreLabel.toLowerCase()} before continuing.`);
          return;
        }
        body.scoreA = Number(a);
        body.scoreB = Number(b);
      }
    }
    const ok = await call(`/api/games/${gameId}/manage`, "PATCH", body, key);
    if (ok) setNotice("Game updated. Players were notified.");
  }

  function participantAction(participantId: string, body: Record<string, unknown>, key: string) {
    return call(`/api/games/${gameId}/participants/${participantId}`, "PATCH", body, key);
  }

  const joined = participants.filter((p) => p.status === "JOINED");
  const waitlisted = participants.filter((p) => p.status === "WAITLISTED");
  const teamA = joined.filter((p) => p.team === "A");
  const teamB = joined.filter((p) => p.team === "B");
  const unassigned = joined.filter((p) => !p.team);
  const live = ["OPEN", "FULL", "IN_PROGRESS"].includes(status);

  return (
    <div className="space-y-6">
      <ErrorMessage message={error} />
      {notice ? <Notice tone="emerald">{notice}</Notice> : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Game status</h2>
            <p className="mt-1 text-sm text-slate-600">
              Current status: <Badge tone={live ? "blue" : "slate"}>{status.replace("_", " ")}</Badge>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["OPEN", "FULL"].includes(status) ? (
              <HostButton type="button" onClick={() => manage("start", "start")} disabled={Boolean(busy)}>
                {busy === "start" ? "Starting..." : "Start game"}
              </HostButton>
            ) : null}
            {status === "IN_PROGRESS" ? (
              <HostButton type="button" onClick={() => manage("complete", "complete")} disabled={Boolean(busy)}>
                {busy === "complete" ? "Completing..." : "Complete game"}
              </HostButton>
            ) : null}
            {status === "COMPLETED" ? (
              <>
                <PrimaryButton type="button" onClick={() => manage("publish-results", "publish")} disabled={Boolean(busy)}>
                  {busy === "publish"
                    ? "Publishing..."
                    : resultsPublishedAt
                      ? "Update published results"
                      : "Publish results"}
                </PrimaryButton>
                <SecondaryButton type="button" onClick={() => manage("reopen", "reopen")} disabled={Boolean(busy)}>
                  {busy === "reopen" ? "Reopening..." : "Reopen for corrections"}
                </SecondaryButton>
              </>
            ) : null}
            {status !== "CANCELLED" && status !== "COMPLETED" ? (
              <DangerButton type="button" onClick={() => manage("cancel", "cancel")} disabled={Boolean(busy)}>
                {busy === "cancel" ? "Cancelling..." : "Cancel game"}
              </DangerButton>
            ) : null}
          </div>
        </div>
        {resultsPublishedAt ? (
          <p className="mt-3 text-xs text-slate-500">
            Results published {new Date(resultsPublishedAt).toLocaleString("en-US", { timeZone: "America/Chicago" })}.
            Changing the score and updating results corrects the record without creating duplicate stats.
          </p>
        ) : null}
      </section>

      {scored && status !== "CANCELLED" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Final score</h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter {scoreLabel.toLowerCase()} for each side. A tie is recorded as a draw.
            {winningSide ? ` Recorded winner: ${winningSide === "DRAW" ? "Draw" : `Team ${winningSide}`}.` : ""}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="scoreA">Team A / {teamAName ?? "Home"} — {scoreLabel}</FieldLabel>
              <TextInput id="scoreA" type="number" min={0} max={999} value={a} onChange={(event) => setA(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="scoreB">Team B / {teamBName ?? "Away"} — {scoreLabel}</FieldLabel>
              <TextInput id="scoreB" type="number" min={0} max={999} value={b} onChange={(event) => setB(event.target.value)} />
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Roster ({joined.length})</h2>
        <p className="mt-1 text-sm text-slate-600">
          Check players in, set attendance, and assign teams before or during the game.
          {unassigned.length > 0 ? ` ${unassigned.length} unassigned.` : ""}
        </p>
        <div className="mt-4 space-y-3">
          {joined.map((participant) => (
            <div key={participant.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={participant.name} src={participant.avatarUrl} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{participant.name}</p>
                    <p className="text-xs text-slate-500">
                      {participant.team ? `Team ${participant.team}` : "No team"} ·{" "}
                      {participant.checkedInAt ? "Checked in" : "Not checked in"} · {participant.attendance}
                    </p>
                  </div>
                </div>
                {live && !participant.checkedInAt ? (
                  <SecondaryButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      participantAction(participant.id, { action: "check-in" }, `checkin-${participant.id}`)
                    }
                  >
                    Check in
                  </SecondaryButton>
                ) : null}
              </div>
              {status !== "CANCELLED" ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <SelectInput
                    aria-label={`Team for ${participant.name}`}
                    value={participant.team ?? ""}
                    disabled={Boolean(busy)}
                    onChange={(event) =>
                      participantAction(
                        participant.id,
                        { action: "assign-team", team: event.target.value || null },
                        `team-${participant.id}`,
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    <option value="A">Team A</option>
                    <option value="B">Team B</option>
                  </SelectInput>
                  <SelectInput
                    aria-label={`Attendance for ${participant.name}`}
                    value={participant.attendance}
                    disabled={Boolean(busy)}
                    onChange={(event) =>
                      participantAction(
                        participant.id,
                        { action: "attendance", attendance: event.target.value },
                        `att-${participant.id}`,
                      )
                    }
                  >
                    <option value="UNKNOWN">Attendance: unknown</option>
                    <option value="PRESENT">Present</option>
                    <option value="LATE">Late</option>
                    <option value="ABSENT">Absent / no-show</option>
                  </SelectInput>
                  {!participant.isHost ? (
                    <DangerButton
                      type="button"
                      className="px-3 py-2 text-xs"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        call(
                          `/api/games/${gameId}/participants/${participant.id}`,
                          "DELETE",
                          undefined,
                          `remove-${participant.id}`,
                        )
                      }
                    >
                      Remove
                    </DangerButton>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
          {joined.length === 0 ? <p className="text-sm text-slate-500">No players on the roster yet.</p> : null}
        </div>
      </section>

      {waitlisted.length > 0 ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <h2 className="text-lg font-semibold text-slate-900">Waiting list ({waitlisted.length})</h2>
          <p className="mt-1 text-sm text-slate-600">
            The earliest waitlisted player is promoted automatically when a roster spot opens. You can also promote manually if a spot is open.
          </p>
          <div className="mt-4 space-y-2">
            {waitlisted.map((participant) => (
              <div key={participant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={participant.name} src={participant.avatarUrl} size="sm" />
                  <span className="text-sm font-medium text-slate-800">{participant.name}</span>
                </div>
                <div className="flex gap-2">
                  <SecondaryButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => participantAction(participant.id, { action: "promote" }, `promote-${participant.id}`)}
                  >
                    Promote to roster
                  </SecondaryButton>
                  <DangerButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      call(`/api/games/${gameId}/participants/${participant.id}`, "DELETE", undefined, `remove-${participant.id}`)
                    }
                  >
                    Remove
                  </DangerButton>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
