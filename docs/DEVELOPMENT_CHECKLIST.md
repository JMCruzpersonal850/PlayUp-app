# PlayUp Development Checklist

Last updated: 2026-12-17

Status legend: **Verified** (implemented and tested) · **Partial** (some pieces work, gaps listed) · **Missing** · **External config** (code depends on a credential or third-party account).

This checklist is the persistent source of truth for the product build. It is updated with every milestone commit.

## Architecture snapshot

| Area | Current choice | Notes |
| --- | --- | --- |
| App | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 | Mobile-first PWA |
| Database | Prisma 7 with SQLite locally / Turso (libSQL) in production | Additive migrations only; PostgreSQL/Supabase was evaluated but no hosted Postgres credentials were available, so the existing SQLite/libSQL architecture is kept and Turso remains the production database path |
| Auth | JWT httpOnly cookie via `jose`, bcrypt password hashes | Production env validation in `src/lib/env.ts` |
| Maps | Google Maps JavaScript + Places API (New), optional | Park list fallback when keys are missing/placeholder |
| Billing | Stripe Checkout + Billing Portal + signed webhook | Monthly and annual prices come from environment variables; no live charges without owner approval |
| Timezone | Venue-local times parsed/formatted as `America/Chicago` (Pensacola) | Independent of server timezone |
| Deployment | Docker (`node server.js`) or Vercel; local `npm run start` uses standalone script | See `DEPLOYMENT.md` |

## Product audit (start of build)

| Requirement area | Start status | Detail |
| --- | --- | --- |
| Existing game discovery, hosting, registration, login, profile, dashboard | Verified | Worked end-to-end against SQLite; kept and extended |
| Game detail API + page | Verified | Included park info and Google Maps link |
| Join / leave game | Verified | Added duplicate/capacity error handling |
| Delete / cancel hosted game | **Broken** | Join error referenced deleting a game but no DELETE route or UI existed. Fixed in Phase 1 |
| Production `npm run start` | **Broken** | `next start` refuses `output: standalone`; standalone bundle was nested under a parent lockfile. Fixed in Phase 1 |
| Timezone correctness | **Broken in production** | `datetime-local` and date formatting used the server timezone. Fixed in Phase 1 (Central Time) |
| Google keys | **Broken out of box** | `.env.example` placeholders enabled a broken map. Fixed in Phase 1 |
| Login/register `next` redirect | **Broken** | Game detail sent `?next=` but forms always went to `/dashboard`. Fixed in Phase 1 |
| Onboarding, 18+ age gate, favorite sports, skill levels, preferences | Missing | Phase 2 |
| Password recovery | Missing | Phase 2 |
| Home feed, personalized discovery, map view | Partial | Basic game list exists; Phase 3 |
| Step-by-step host wizard, recurring games, private games, game formats | Missing | Phase 4 |
| Friends, player search, invites | Missing | Phase 5 |
| Teams, rosters, team chat, team stats | Missing | Phase 5 |
| Direct messages, game chat | Missing | Phase 5 |
| Community feed, reactions, comments | Missing | Phase 5 |
| Waiting list + automatic promotion | Missing | Phase 4 |
| Game-day management, check-in, attendance, scores, results | Missing | Phase 6 |
| Player statistics and history | Missing | Phase 6 |
| Pro subscription (Stripe), server-side gating, billing management | Missing | Phase 7 |
| Notifications center, preferences, unread badges | Missing | Phase 8 |
| Admin dashboard, moderation, reports, suspensions, audit log | Missing | Phase 8 |
| Privacy, terms, help, settings | Missing | Phase 8 |
| Premium mobile UI (white/blue theme, bottom nav, PWA polish) | Partial | Dark theme shell; PWA manifest/icons exist; Phase 9 |
| Automated tests | Partial | Unit tests + HTTP smoke suite added in Phase 1; expand per phase |
| Production deployment + preview URL | External config | Needs database URL (Turso), JWT secret, Google keys, Stripe keys and hosting account access |

## Phase 1 — Audit, fixes and production readiness

- [x] Fix local `npm run start` for standalone output (`scripts/start-standalone.mjs`)
- [x] Root standalone tracing at the project directory (`next.config.ts`)
- [x] Load `.env` in the standalone start script and resolve relative SQLite paths
- [x] Parse and format all game times in Pensacola (Central) time
- [x] Default game time two days ahead at 6:00 PM Central
- [x] Ignore placeholder Google keys/map IDs; fall back to the park list
- [x] Comment Google placeholder keys in `.env.example`
- [x] Add `DELETE /api/games/[id]` (host only) and Cancel game UI
- [x] Make `?next=` redirects work for login and registration with safe-path validation
- [x] Only list upcoming games in discovery and dashboard
- [x] Validate that games use a real Pensacola park and canonical park coordinates
- [x] Add unit tests (`npm test`) and run full HTTP smoke test
- [x] Add `allowScripts` approvals for npm 12 installs

## Phase 2 — Authentication, onboarding and profiles

- [ ] Add 18+ date of birth, avatar, city, sports, skill levels, distance and notification preferences to the data model
- [ ] Multi-step onboarding page after registration
- [ ] Age gate (18+) enforced server-side for joining/hosting
- [ ] Player profile customization (avatar URL, bio, city, sports, skill levels, privacy)
- [ ] Public player profile at `/players/[id]`
- [ ] Password recovery request + reset pages with hashed, expiring tokens (email delivery when configured)
- [ ] Settings page for account, notification preferences and privacy

## Phase 3 — Discovery, parks and maps

- [ ] Personalized home feed (`/home`) with sport chips, today, nearby, joined, hosted by friends and activity
- [ ] Discover filters: sport, distance, date, time, skill level, spots, age range, park, format
- [ ] List and map views without requiring a Google key
- [ ] Parks directory and park detail pages (info, map link, upcoming games, create game here)
- [ ] Park data persisted in the database with admin management and multi-city fields
- [ ] Sport catalogue persisted in the database with formats and team configuration

## Phase 4 — Hosting, joining, rosters and waiting lists

- [ ] Pro-gated, step-by-step host wizard (sport, park, time, settings, review)
- [ ] Edit game page
- [ ] Recurring games, expected duration, age range, format, equipment, rules, parking, meeting point, private games
- [ ] Game statuses: draft/open/full/in progress/completed/cancelled
- [ ] Join solo, join with friends (invites), invite friends to games
- [ ] Automatic waiting list at capacity with promotion on leave/removal
- [ ] Host roster tools: remove participant, invite player
- [ ] Shareable game link; report game

## Phase 5 — Friends, teams, messaging and community

- [ ] Player search and friend requests (send, accept, decline, remove, block)
- [ ] Teams: create, edit, invite/accept members, roles, roster, team chat, team games and stats
- [ ] Pickup-game team assignment (without permanent teams)
- [ ] Direct messages inbox and threads
- [ ] Game chat
- [ ] Community feed with posts, reactions and comments
- [ ] Report users/posts/messages

## Phase 6 — Game day, results and statistics

- [ ] Host management screen: roster, check-in, attendance, assign teams, start game
- [ ] Score entry, completion and publish results (with corrections without duplicate stats)
- [ ] Player stats (games played, hosted, wins, losses, attendance, recent games) from real completed games
- [ ] Team stats and game history
- [ ] Results list and shareable result view

## Phase 7 — Pro subscriptions and billing

- [ ] Subscription model and Stripe Customer/Checkout/Portal integration (monthly and annual, price IDs from env)
- [ ] Signed Stripe webhook updates subscription state
- [ ] Server-side Pro gate for hosting, recurring games, team management and host tools
- [ ] Membership page with plan status, upgrade, cancel-at-period-end and billing portal
- [ ] Admin ability to grant/revoke Pro for support cases
- [ ] No live charges without owner-provided Stripe keys

## Phase 8 — Notifications, admin and moderation

- [ ] Notification model + center with unread badge, deep links and mark-as-read
- [ ] Notifications for joins, leaves, invites, friend requests, team invites, waitlist openings, cancellations, results, reminders
- [ ] Optional email delivery when configured; in-app always works
- [ ] Admin dashboard: overview, users (suspend/unsuspend/roles), games, parks, sports, subscriptions, reports, audit log
- [ ] Reports/moderation queue with resolve/dismiss and user suspension
- [ ] Privacy, terms, help, settings, legal drafts marked for owner/legal review
- [ ] Rate limiting and abuse protection on sensitive endpoints

## Phase 9 — Premium UI, mobile/PWA

- [ ] Light premium theme (white surfaces, vibrant blue primary, green hosting actions)
- [ ] Mobile bottom navigation: Home, Discover, Host, My Games, Profile; messages/notifications access
- [ ] Sticky primary actions, rounded cards, avatars, roster indicators, loading/empty/error/success states
- [ ] Responsive desktop layout
- [ ] PWA standalone experience, app icon and manifest review
- [ ] Accessibility pass (labels, focus states, contrast, keyboard)

## Phase 10 — Testing and production readiness

- [ ] Unit tests for new helpers/validators
- [ ] Integration/API tests for each workflow
- [ ] Browser end-to-end checks at mobile and desktop sizes with multiple accounts
- [ ] Production build, migrations and deployment docs updated
- [ ] Preview deployment when credentials/hosting access are available

## Definition of Done verification

| Step | Status |
| --- | --- |
| 1. Register a new player | Pending Phase 2 verification |
| 2. Complete sports profile | Pending |
| 3. Discover real local parks | Pending |
| 4. Upgrade one account to Pro (Stripe test mode) | Needs Stripe test keys; admin grant fallback |
| 5. Create a basketball game at a Pensacola park | Pending |
| 6. Discover that game from another account | Pending |
| 7. Join the game | Pending |
| 8. Receive correct notifications | Pending |
| 9. Communicate through game chat | Pending |
| 10. Invite friends | Pending |
| 11. Fill the roster | Pending |
| 12. Waiting-list promotion | Pending |
| 13. Check in players | Pending |
| 14. Start and complete the game | Pending |
| 15. Record scores and publish results | Pending |
| 16. Updated player stats and game history | Pending |
| 17. Manage membership and account settings | Pending |
| 18. Administrator manages the platform | Pending |
