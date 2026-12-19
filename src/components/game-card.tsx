import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { getOpenSpots } from "@/lib/games";
import { formatGameDate, formatRelativeDate } from "@/lib/time";
import { sportEmoji } from "@/lib/utils";
import { Avatar, Badge } from "@/components/ui";
import { ShareButton } from "@/components/share-button";

export type GameCardData = {
  id: string;
  title: string;
  sport: string;
  location: string;
  parkName?: string | null;
  dateTime: string;
  maxPlayers: number;
  minPlayers?: number;
  skillLevel: string;
  format?: string;
  status?: string;
  host: { name: string; avatarUrl?: string | null };
  participants: Array<{ status: string; user?: { name: string; avatarUrl?: string | null } }>;
  distanceMiles?: number | null;
};

export function GameCard({ game, showShare = true }: { game: GameCardData; showShare?: boolean }) {
  const openSpots = getOpenSpots(game);
  const joined = game.participants.filter((participant) => participant.status === "JOINED");
  const isFull = openSpots === 0;
  const isClosed = ["CANCELLED", "COMPLETED", "IN_PROGRESS"].includes(game.status ?? "");
  const going = joined.slice(0, 4);

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-3">
        <Badge tone="blue">
          <span aria-hidden="true">{sportEmoji(game.sport)}</span>
          {game.sport}
          {game.format ? ` · ${game.format}` : ""}
        </Badge>
        {game.status === "CANCELLED" ? (
          <Badge tone="rose">Cancelled</Badge>
        ) : game.status === "COMPLETED" ? (
          <Badge tone="slate">Completed</Badge>
        ) : isFull ? (
          <Badge tone="amber">Full · waitlist open</Badge>
        ) : (
          <Badge tone="emerald">{openSpots} spot{openSpots === 1 ? "" : "s"} left</Badge>
        )}
      </div>

      <Link href={`/games/${game.id}`} className="group">
        <h3 className="text-lg font-semibold leading-snug text-slate-900 group-hover:text-blue-600">
          {game.title}
        </h3>
      </Link>

      <div className="mt-3 space-y-1.5 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {formatGameDate(game.dateTime)} · {formatRelativeDate(game.dateTime)}
          </span>
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {game.parkName ?? game.location}
            {game.distanceMiles != null ? ` · ${game.distanceMiles} mi away` : ""}
          </span>
        </p>
        <p className="flex items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {joined.length}/{game.maxPlayers} players · {game.skillLevel}
          </span>
        </p>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-500"
          style={{ width: `${Math.min(100, Math.round((joined.length / Math.max(game.maxPlayers, 1)) * 100))}%` }}
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {going.map((participant, index) => (
              <span key={index} className="rounded-full ring-2 ring-white">
                <Avatar name={participant.user?.name ?? "Player"} src={participant.user?.avatarUrl} size="sm" />
              </span>
            ))}
          </div>
          <span className="text-xs text-slate-500">Hosted by {game.host.name}</span>
        </div>
        <div className="flex items-center gap-2">
          {showShare ? <ShareButton path={`/games/${game.id}`} title={game.title} label="" /> : null}
          <Link
            href={`/games/${game.id}`}
            className="rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            {isClosed ? "View" : isFull ? "Join waitlist" : "Join game"}
          </Link>
        </div>
      </div>
    </article>
  );
}
