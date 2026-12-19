import { redirect } from "next/navigation";
import { FriendsClient, type FriendPerson } from "@/components/friends-client";
import { PageShell, SectionHeading } from "@/components/ui";
import { parseJsonList, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const personSelect = {
  select: { id: true, name: true, avatarUrl: true, city: true, state: true, favoriteSports: true },
} as const;

function toPerson(user: {
  id: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  state: string | null;
  favoriteSports: string;
}): FriendPerson {
  return { ...user, favoriteSports: parseJsonList(user.favoriteSports) };
}

export default async function FriendsPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/friends");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const [friendships, blocks] = await Promise.all([
    prisma.friendship.findMany({
      where: { OR: [{ requesterId: user.id }, { addresseeId: user.id }] },
      include: { requester: personSelect, addressee: personSelect },
      orderBy: { createdAt: "desc" },
    }),
    prisma.block.findMany({ where: { blockerId: user.id }, include: { blocked: personSelect } }),
  ]);

  const friends = friendships
    .filter((f) => f.status === "ACCEPTED")
    .map((f) => ({
      id: f.id,
      createdAt: f.createdAt.toISOString(),
      person: toPerson(f.requesterId === user.id ? f.addressee : f.requester),
    }));
  const incoming = friendships
    .filter((f) => f.status === "PENDING" && f.addresseeId === user.id)
    .map((f) => ({ id: f.id, createdAt: f.createdAt.toISOString(), person: toPerson(f.requester) }));
  const outgoing = friendships
    .filter((f) => f.status === "PENDING" && f.requesterId === user.id)
    .map((f) => ({ id: f.id, createdAt: f.createdAt.toISOString(), person: toPerson(f.addressee) }));

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Social"
        title="Friends"
        description="Add players you enjoy playing with. Friends can message you, invite you to games, and see your friends-only profile."
      />
      <FriendsClient
        friends={friends}
        incoming={incoming}
        outgoing={outgoing}
        blocked={blocks.map((block) => toPerson(block.blocked))}
      />
    </PageShell>
  );
}
