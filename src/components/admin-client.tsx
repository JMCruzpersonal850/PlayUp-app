"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Card, DangerButton, ErrorMessage, FieldLabel, PrimaryButton, SecondaryButton, SelectInput, TextArea, TextInput } from "@/components/ui";
import { SPORTS } from "@/lib/constants";

type AdminData = {
  stats: {
    users: number;
    proMembers: number;
    games: number;
    upcomingGames: number;
    completedGames: number;
    parks: number;
    teams: number;
    posts: number;
    openReports: number;
  };
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isSuspended: boolean;
    suspendedReason: string | null;
    onboardingCompleted: boolean;
    city: string | null;
    state: string | null;
    createdAt: string;
    hostedCount: number;
    joinedCount: number;
    subscription: { status: string; interval: string; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
  }>;
  games: Array<{
    id: string;
    title: string;
    sport: string;
    status: string;
    dateTime: string;
    parkName: string | null;
    host: { id: string; name: string };
    maxPlayers: number;
    participantCount: number;
    isPrivate: boolean;
  }>;
  reports: Array<{
    id: string;
    targetType: string;
    targetId: string;
    reason: string;
    details: string | null;
    status: string;
    resolutionNote: string | null;
    createdAt: string;
    reporter: { id: string; name: string };
    resolvedBy: { id: string; name: string } | null;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    details: string | null;
    createdAt: string;
    actor: { id: string; name: string } | null;
  }>;
  subscriptions: Array<{
    id: string;
    status: string;
    interval: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    stripeCustomerId: string | null;
    user: { id: string; name: string; email: string };
  }>;
  parks: Array<{
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    address: string;
    latitude: number;
    longitude: number;
    isActive: boolean;
    sports: string[];
  }>;
  sports: Array<{
    id: string;
    slug: string;
    name: string;
    defaultMaxPlayers: number;
    defaultFormat: string;
    scoringType: string;
    isActive: boolean;
    sortOrder: number;
  }>;
};

const TABS = ["Overview", "Users", "Games", "Reports", "Parks", "Sports", "Subscriptions", "Audit"] as const;
type Tab = (typeof TABS)[number];

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function AdminClient({ meId }: { meId: string }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/overview", { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as Partial<AdminData> & { error?: string };
      if (!response.ok || !body.stats) {
        setLoadError(body.error ?? "Unable to load admin data");
        return;
      }
      setLoadError("");
      setData(body as AdminData);
    } catch {
      setLoadError("Unable to load admin data. Check your connection.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function call(url: string, method: string, body: unknown, key: string, success: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Action failed");
        return;
      }
      setNotice(success);
      await load();
    } catch {
      setError("Action failed. Check your connection.");
    } finally {
      setBusy("");
    }
  }

  // Park form state
  const [parkForm, setParkForm] = useState({
    name: "",
    city: "Pensacola",
    state: "FL",
    address: "",
    latitude: "30.4213",
    longitude: "-87.2169",
    sports: "Basketball,Pickleball",
    amenities: "Parking,Restrooms",
    hours: "",
    parkingInfo: "",
    photoUrl: "",
    description: "",
  });

  if (loadError) {
    return (
      <Card>
        <ErrorMessage message={loadError} />
        <SecondaryButton type="button" className="mt-3" onClick={() => void load()}>Retry</SecondaryButton>
      </Card>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === item ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
            }`}
          >
            {item}
            {item === "Reports" && data.stats.openReports > 0 ? (
              <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{data.stats.openReports}</span>
            ) : null}
          </button>
        ))}
      </div>

      <ErrorMessage message={error} />
      {notice ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}

      {tab === "Overview" ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ["Users", data.stats.users],
              ["Pro members", data.stats.proMembers],
              ["Games", data.stats.games],
              ["Upcoming", data.stats.upcomingGames],
              ["Completed", data.stats.completedGames],
              ["Parks", data.stats.parks],
              ["Teams", data.stats.teams],
              ["Posts", data.stats.posts],
              ["Open reports", data.stats.openReports],
            ].map(([label, value]) => (
              <Card key={String(label)} className="p-4">
                <p className="text-2xl font-bold text-slate-900">{value}</p>
                <p className="text-xs font-medium text-slate-500">{label}</p>
              </Card>
            ))}
          </div>
          <Card>
            <h2 className="text-lg font-semibold text-slate-900">Admin quick guide</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li><strong>Users:</strong> suspend or restore accounts, change roles, grant or revoke Pro membership.</li>
              <li><strong>Games:</strong> cancel or delete any game on the platform.</li>
              <li><strong>Reports:</strong> review community and game reports; resolve or dismiss with a note. Resolving a player report can suspend the reported account.</li>
              <li><strong>Parks & Sports:</strong> add or deactivate parks and configure sport defaults for new markets.</li>
              <li><strong>Audit:</strong> every admin action is recorded with actor, target, and timestamp.</li>
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Admin APIs enforce role and active status on the server for every request.
            </p>
          </Card>
        </div>
      ) : null}

      {tab === "Users" ? (
        <div className="space-y-3">
          {data.users.map((user) => {
            const pro = user.subscription && ["ACTIVE", "TRIALING"].includes(user.subscription.status);
            return (
              <Card key={user.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      {user.name}
                      <Badge tone={user.role === "ADMIN" ? "blue" : "slate"}>{user.role}</Badge>
                      {pro ? <Badge tone="emerald">Pro {user.subscription!.interval.toLowerCase()}</Badge> : <Badge>Free</Badge>}
                      {user.isSuspended ? <Badge tone="rose">Suspended</Badge> : null}
                      {!user.onboardingCompleted ? <Badge tone="amber">Onboarding incomplete</Badge> : null}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-slate-600">{user.email}</p>
                    <p className="text-xs text-slate-500">
                      {[user.city && user.state ? `${user.city}, ${user.state}` : null, `Joined ${formatDate(user.createdAt)}`, `Hosted ${user.hostedCount}`, `Participation records ${user.joinedCount}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {user.isSuspended && user.suspendedReason ? (
                      <p className="mt-1 text-xs text-rose-600">Reason: {user.suspendedReason}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/players/${user.id}`} className="text-xs font-semibold text-blue-600 hover:underline">Profile</Link>
                    {user.isSuspended ? (
                      <SecondaryButton
                        type="button"
                        className="px-3 py-1.5 text-xs"
                        disabled={Boolean(busy)}
                        onClick={() => call(`/api/admin/users/${user.id}`, "PATCH", { action: "unsuspend" }, `user-${user.id}`, `${user.name} restored.`)}
                      >
                        Unsuspend
                      </SecondaryButton>
                    ) : (
                      <DangerButton
                        type="button"
                        className="px-3 py-1.5 text-xs"
                        disabled={Boolean(busy) || user.id === meId}
                        onClick={() => {
                          const reason = window.prompt(`Suspend ${user.name}? They will be signed out and hidden. Reason:`);
                          if (reason !== null) void call(`/api/admin/users/${user.id}`, "PATCH", { action: "suspend", reason }, `user-${user.id}`, `${user.name} suspended.`);
                        }}
                      >
                        Suspend
                      </DangerButton>
                    )}
                    {user.id !== meId ? (
                      <SecondaryButton
                        type="button"
                        className="px-3 py-1.5 text-xs"
                        disabled={Boolean(busy)}
                        onClick={() => call(`/api/admin/users/${user.id}`, "PATCH", { action: "role", role: user.role === "ADMIN" ? "USER" : "ADMIN" }, `user-${user.id}`, `${user.name} role updated.`)}
                      >
                        Make {user.role === "ADMIN" ? "user" : "admin"}
                      </SecondaryButton>
                    ) : null}
                    {pro ? (
                      <SecondaryButton
                        type="button"
                        className="px-3 py-1.5 text-xs"
                        disabled={Boolean(busy)}
                        onClick={() => {
                          if (window.confirm(`Revoke Pro membership for ${user.name}?`)) {
                            void call(`/api/admin/users/${user.id}`, "PATCH", { action: "revoke-pro" }, `user-${user.id}`, `${user.name} moved to free plan.`);
                          }
                        }}
                      >
                        Revoke Pro
                      </SecondaryButton>
                    ) : (
                      <>
                        <SecondaryButton
                          type="button"
                          className="px-3 py-1.5 text-xs"
                          disabled={Boolean(busy)}
                          onClick={() => call(`/api/admin/users/${user.id}`, "PATCH", { action: "grant-pro", interval: "monthly", reason: "Admin grant" }, `user-${user.id}`, `${user.name} granted Pro monthly.`)}
                        >
                          Grant Pro monthly
                        </SecondaryButton>
                        <SecondaryButton
                          type="button"
                          className="px-3 py-1.5 text-xs"
                          disabled={Boolean(busy)}
                          onClick={() => call(`/api/admin/users/${user.id}`, "PATCH", { action: "grant-pro", interval: "annual", reason: "Admin grant" }, `user-${user.id}`, `${user.name} granted Pro annual.`)}
                        >
                          Pro annual
                        </SecondaryButton>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === "Games" ? (
        <div className="space-y-3">
          {data.games.map((game) => (
            <Card key={game.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <Link href={`/games/${game.id}`} className="hover:text-blue-600">{game.title}</Link>
                  <Badge tone={game.status === "CANCELLED" ? "rose" : game.status === "COMPLETED" ? "emerald" : "blue"}>{game.status.replace("_", " ")}</Badge>
                  {game.isPrivate ? <Badge tone="amber">Private</Badge> : null}
                </p>
                <p className="text-xs text-slate-500">
                  {game.sport} · Host {game.host.name} · {game.participantCount}/{game.maxPlayers} · {formatDate(game.dateTime)} · {game.parkName ?? "No park"}
                </p>
              </div>
              <div className="flex gap-2">
                {game.status !== "CANCELLED" && game.status !== "COMPLETED" ? (
                  <SecondaryButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    disabled={Boolean(busy)}
                    onClick={() => {
                      if (window.confirm(`Cancel "${game.title}"? Players will be notified.`)) {
                        void call(`/api/admin/games/${game.id}`, "PATCH", { action: "cancel" }, `game-${game.id}`, "Game cancelled and players notified.");
                      }
                    }}
                  >
                    Cancel game
                  </SecondaryButton>
                ) : null}
                <DangerButton
                  type="button"
                  className="px-3 py-1.5 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    if (window.confirm(`Permanently delete "${game.title}" and all its roster/chat data?`)) {
                      void call(`/api/admin/games/${game.id}`, "DELETE", undefined, `game-${game.id}`, "Game deleted.");
                    }
                  }}
                >
                  Delete
                </DangerButton>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "Reports" ? (
        <div className="space-y-3">
          {data.reports.length === 0 ? <Card><p className="text-sm text-slate-500">No reports have been filed.</p></Card> : null}
          {data.reports.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              busy={Boolean(busy)}
              onSubmit={(status, note, suspendUser) =>
                call(
                  `/api/admin/reports/${report.id}`,
                  "PATCH",
                  { status, resolutionNote: note || undefined, suspendUser },
                  `report-${report.id}`,
                  `Report marked ${status.toLowerCase()}.`,
                )
              }
            />
          ))}
        </div>
      ) : null}

      {tab === "Parks" ? (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <h2 className="text-lg font-semibold text-slate-900">Add a park</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void call(
                  "/api/admin/parks",
                  "POST",
                  {
                    ...parkForm,
                    latitude: Number(parkForm.latitude),
                    longitude: Number(parkForm.longitude),
                    sports: parkForm.sports.split(",").map((item) => item.trim()).filter(Boolean),
                    amenities: parkForm.amenities.split(",").map((item) => item.trim()).filter(Boolean),
                  },
                  "park-create",
                  `${parkForm.name} added.`,
                ).then(() => setParkForm({ ...parkForm, name: "", address: "", description: "" }));
              }}
            >
              <div><FieldLabel htmlFor="park-name">Park name</FieldLabel><TextInput id="park-name" value={parkForm.name} onChange={(e) => setParkForm({ ...parkForm, name: e.target.value })} required minLength={2} /></div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2"><FieldLabel htmlFor="park-address">Address</FieldLabel><TextInput id="park-address" value={parkForm.address} onChange={(e) => setParkForm({ ...parkForm, address: e.target.value })} /></div>
                <div><FieldLabel htmlFor="park-state">State</FieldLabel><TextInput id="park-state" value={parkForm.state} onChange={(e) => setParkForm({ ...parkForm, state: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><FieldLabel htmlFor="park-lat">Latitude</FieldLabel><TextInput id="park-lat" value={parkForm.latitude} onChange={(e) => setParkForm({ ...parkForm, latitude: e.target.value })} /></div>
                <div><FieldLabel htmlFor="park-lng">Longitude</FieldLabel><TextInput id="park-lng" value={parkForm.longitude} onChange={(e) => setParkForm({ ...parkForm, longitude: e.target.value })} /></div>
              </div>
              <div><FieldLabel htmlFor="park-sports">Sports (comma separated)</FieldLabel><TextInput id="park-sports" value={parkForm.sports} onChange={(e) => setParkForm({ ...parkForm, sports: e.target.value })} /></div>
              <div><FieldLabel htmlFor="park-amenities">Amenities (comma separated)</FieldLabel><TextInput id="park-amenities" value={parkForm.amenities} onChange={(e) => setParkForm({ ...parkForm, amenities: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><FieldLabel htmlFor="park-hours">Hours</FieldLabel><TextInput id="park-hours" value={parkForm.hours} onChange={(e) => setParkForm({ ...parkForm, hours: e.target.value })} /></div>
                <div><FieldLabel htmlFor="park-parking">Parking</FieldLabel><TextInput id="park-parking" value={parkForm.parkingInfo} onChange={(e) => setParkForm({ ...parkForm, parkingInfo: e.target.value })} /></div>
              </div>
              <div><FieldLabel htmlFor="park-photo">Photo URL (optional)</FieldLabel><TextInput id="park-photo" value={parkForm.photoUrl} onChange={(e) => setParkForm({ ...parkForm, photoUrl: e.target.value })} /></div>
              <div><FieldLabel htmlFor="park-description">Description</FieldLabel><TextArea id="park-description" value={parkForm.description} onChange={(e) => setParkForm({ ...parkForm, description: e.target.value })} rows={2} /></div>
              <PrimaryButton type="submit" disabled={busy === "park-create"}>{busy === "park-create" ? "Adding..." : "Add park"}</PrimaryButton>
            </form>
          </Card>
          <div className="space-y-2">
            {data.parks.map((park) => (
              <Card key={park.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Link href={`/parks/${park.slug}`} className="hover:text-blue-600">{park.name}</Link>
                    {park.isActive ? <Badge tone="emerald">Active</Badge> : <Badge tone="slate">Inactive</Badge>}
                  </p>
                  <p className="truncate text-xs text-slate-500">{park.address} · {park.sports.join(", ")}</p>
                </div>
                <SecondaryButton
                  type="button"
                  className="px-3 py-1.5 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => call(`/api/admin/parks/${park.id}`, "PATCH", { isActive: !park.isActive }, `park-${park.id}`, `${park.name} updated.`)}
                >
                  {park.isActive ? "Deactivate" : "Activate"}
                </SecondaryButton>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "Sports" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {data.sports.map((sport) => (
            <Card key={sport.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-semibold text-slate-900">
                  {sport.name} {sport.isActive ? <Badge tone="emerald">Active</Badge> : <Badge tone="slate">Hidden</Badge>}
                </p>
                <p className="text-xs text-slate-500">
                  Default max {sport.defaultMaxPlayers} · {sport.defaultFormat} · scoring: {sport.scoringType} · order {sport.sortOrder}
                </p>
              </div>
              <div className="flex gap-2">
                <SecondaryButton
                  type="button"
                  className="px-3 py-1.5 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    const next = window.prompt(`Default max players for ${sport.name}:`, String(sport.defaultMaxPlayers));
                    if (next && Number(next) >= 2) {
                      void call(`/api/admin/sports/${sport.id}`, "PATCH", { defaultMaxPlayers: Number(next) }, `sport-${sport.id}`, `${sport.name} updated.`);
                    }
                  }}
                >
                  Edit max players
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="px-3 py-1.5 text-xs"
                  disabled={Boolean(busy)}
                  onClick={() => call(`/api/admin/sports/${sport.id}`, "PATCH", { isActive: !sport.isActive }, `sport-${sport.id}`, `${sport.name} updated.`)}
                >
                  {sport.isActive ? "Hide" : "Activate"}
                </SecondaryButton>
              </div>
            </Card>
          ))}
          <Card className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-slate-900">Adding a new sport</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              New sports need format and scoring configuration in <code>src/lib/sports.ts</code> as well as a database row so
              hosting, validation, and results know how the sport works. Known sports: {SPORTS.join(", ")}.
            </p>
          </Card>
        </div>
      ) : null}

      {tab === "Subscriptions" ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Interval</th>
                <th className="px-4 py-3">Period end</th>
                <th className="px-4 py-3">Stripe customer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.subscriptions.map((subscription) => (
                <tr key={subscription.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{subscription.user.name}</p>
                    <p className="text-xs text-slate-500">{subscription.user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={subscription.status === "ACTIVE" ? "emerald" : subscription.status === "CANCELED" ? "rose" : "slate"}>
                      {subscription.status}{subscription.cancelAtPeriodEnd ? " · cancels at period end" : ""}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{subscription.interval}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(subscription.currentPeriodEnd)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{subscription.stripeCustomerId ? `${subscription.stripeCustomerId.slice(0, 14)}…` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "Audit" ? (
        <div className="space-y-2">
          {data.auditLogs.length === 0 ? <Card><p className="text-sm text-slate-500">No admin actions recorded yet.</p></Card> : null}
          {data.auditLogs.map((log) => (
            <Card key={log.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{log.action.replaceAll("_", " ")}</p>
                <p className="text-xs text-slate-500">
                  {log.actor?.name ?? "System"} · {log.targetType}{log.targetId ? ` ${log.targetId.slice(0, 12)}…` : ""}
                  {log.details ? ` · ${log.details}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-xs text-slate-400">{formatDate(log.createdAt)}</span>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ReportRow({
  report,
  busy,
  onSubmit,
}: {
  report: AdminData["reports"][number];
  busy: boolean;
  onSubmit: (status: string, note: string, suspendUser: boolean) => Promise<void> | void;
}) {
  const [note, setNote] = useState(report.resolutionNote ?? "");
  const [suspendUser, setSuspendUser] = useState(false);
  const [status, setStatus] = useState(report.status === "OPEN" ? "RESOLVED" : report.status);
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
            <Badge tone={report.status === "OPEN" ? "amber" : report.status === "RESOLVED" ? "emerald" : "slate"}>{report.status}</Badge>
            {report.targetType} · {report.reason}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Reported by {report.reporter.name} · {formatDate(report.createdAt)} · target {report.targetId.slice(0, 12)}…
            {report.resolvedBy ? ` · handled by ${report.resolvedBy.name}` : ""}
          </p>
          {report.details ? <p className="mt-2 text-sm text-slate-700">{report.details}</p> : null}
        </div>
        {report.targetType === "GAME" || report.targetType === "POST" ? (
          <Link
            href={report.targetType === "GAME" ? `/games/${report.targetId}` : "/community"}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            View {report.targetType.toLowerCase()}
          </Link>
        ) : report.targetType === "USER" ? (
          <Link href={`/players/${report.targetId}`} className="text-xs font-semibold text-blue-600 hover:underline">View player</Link>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-[160px_1fr_auto]">
        <SelectInput aria-label="Report status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="OPEN">Open</option>
          <option value="RESOLVED">Resolved</option>
          <option value="DISMISSED">Dismissed</option>
        </SelectInput>
        <TextInput value={note} onChange={(event) => setNote(event.target.value)} placeholder="Resolution note (internal)" aria-label="Resolution note" />
        <PrimaryButton type="button" disabled={busy} onClick={() => onSubmit(status, note, suspendUser)}>
          Save
        </PrimaryButton>
      </div>
      {report.targetType === "USER" && status === "RESOLVED" ? (
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" checked={suspendUser} onChange={(event) => setSuspendUser(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-rose-600" />
          Also suspend the reported account
        </label>
      ) : null}
    </Card>
  );
}
