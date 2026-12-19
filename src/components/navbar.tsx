import Link from "next/link";
import {
  Bell,
  CalendarDays,
  Compass,
  Home,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  Users,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getUnreadMessageCount, getUnreadNotificationCount } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

function CountBadge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={`absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export async function Navbar() {
  const session = await getSessionUser();
  let role: string | null = null;
  let unreadNotifications = 0;
  let unreadMessages = 0;

  if (session) {
    const [user, notifications, messages] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.id }, select: { role: true, avatarUrl: true, name: true } }),
      getUnreadNotificationCount(session.id),
      getUnreadMessageCount(session.id),
    ]);
    role = user?.role ?? null;
    unreadNotifications = notifications;
    unreadMessages = messages;
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Trophy className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">PlayUp</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium text-slate-600 md:flex">
            <Link href={session ? "/home" : "/"} className="hover:text-blue-600">
              Home
            </Link>
            <Link href="/games" className="hover:text-blue-600">
              Discover
            </Link>
            <Link href="/parks" className="hover:text-blue-600">
              Parks
            </Link>
            <Link href="/community" className="hover:text-blue-600">
              Community
            </Link>
            <Link href="/teams" className="hover:text-blue-600">
              Teams
            </Link>
            {session ? (
              <Link href="/my-games" className="hover:text-blue-600">
                My Games
              </Link>
            ) : null}
            {role === "ADMIN" ? (
              <Link href="/admin" className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700">
                <ShieldCheck className="h-4 w-4" /> Admin
              </Link>
            ) : null}
          </nav>

          <div className="flex items-center gap-1.5">
            {session ? (
              <>
                <Link
                  href="/messages"
                  aria-label={`Messages${unreadMessages ? ` (${unreadMessages} unread)` : ""}`}
                  className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
                >
                  <MessageSquare className="h-5 w-5" />
                  <CountBadge count={unreadMessages} />
                </Link>
                <Link
                  href="/notifications"
                  aria-label={`Notifications${unreadNotifications ? ` (${unreadNotifications} unread)` : ""}`}
                  className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
                >
                  <Bell className="h-5 w-5" />
                  <CountBadge count={unreadNotifications} />
                </Link>
                <Link
                  href={role === "ADMIN" ? "/games/new" : "/pro"}
                  className="ml-1 hidden items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 sm:inline-flex"
                >
                  <Plus className="h-4 w-4" /> Host
                </Link>
                <Link
                  href="/profile"
                  className="ml-1 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  {session.name.split(" ")[0]}
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 hover:text-blue-600">
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 py-1.5 text-[11px] font-medium text-slate-500">
          <Link href={session ? "/home" : "/"} className="flex flex-col items-center gap-0.5 py-1">
            <Home className="h-5 w-5" /> Home
          </Link>
          <Link href="/games" className="flex flex-col items-center gap-0.5 py-1">
            <Compass className="h-5 w-5" /> Discover
          </Link>
          <Link href={session ? (role === "ADMIN" ? "/games/new" : "/pro") : "/login?next=/games/new"} className="flex flex-col items-center gap-0.5 py-1">
            <span className="-mt-4 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <Plus className="h-6 w-6" />
            </span>
            <span className="text-emerald-700">Host</span>
          </Link>
          <Link href={session ? "/my-games" : "/login"} className="flex flex-col items-center gap-0.5 py-1">
            <CalendarDays className="h-5 w-5" /> My Games
          </Link>
          <Link href={session ? "/profile" : "/login"} className="flex flex-col items-center gap-0.5 py-1">
            <UserIcon className="h-5 w-5" /> Profile
          </Link>
        </div>
      </nav>
    </>
  );
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="font-medium text-slate-700">PlayUp · Find people to play sports with.</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/games" className="inline-flex items-center gap-1 hover:text-blue-600">
            <MapPin className="h-4 w-4" /> Discover
          </Link>
          <Link href="/parks" className="inline-flex items-center gap-1 hover:text-blue-600">
            <Users className="h-4 w-4" /> Parks
          </Link>
          <Link href="/community" className="hover:text-blue-600">
            Community
          </Link>
          <Link href="/teams" className="hover:text-blue-600">
            Teams
          </Link>
          <Link href="/pro" className="hover:text-blue-600">
            PlayUp Pro
          </Link>
          <Link href="/help" className="hover:text-blue-600">
            Help
          </Link>
          <Link href="/safety" className="hover:text-blue-600">
            Safety
          </Link>
          <Link href="/privacy" className="hover:text-blue-600">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-blue-600">
            Terms
          </Link>
        </div>
      </div>
    </footer>
  );
}
