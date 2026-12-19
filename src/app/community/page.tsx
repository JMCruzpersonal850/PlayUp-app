import { redirect } from "next/navigation";
import { CommunityClient, type PostItem } from "@/components/community-client";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { postInclude, serializePostFor } from "@/lib/community";
import { prisma } from "@/lib/prisma";

export default async function CommunityPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/community");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const [blocks, friendships, posts] = await Promise.all([
    prisma.block.findMany({
      where: { OR: [{ blockerId: user.id }, { blockedId: user.id }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.friendship.findMany({
      where: { status: "ACCEPTED", OR: [{ requesterId: user.id }, { addresseeId: user.id }] },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.communityPost.findMany({ include: postInclude, orderBy: { createdAt: "desc" }, take: 60 }),
  ]);

  const hidden = new Set(blocks.flatMap((block) => [block.blockerId, block.blockedId]));
  const friendIds = new Set(
    friendships.map((f) => (f.requesterId === user.id ? f.addresseeId : f.requesterId)),
  );
  const serialized = posts
    .filter((post) => !hidden.has(post.userId))
    .map((post) => serializePostFor(post, user.id, friendIds)) as unknown as PostItem[];

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Community"
        title="Pickup feed"
        description="Share updates, ask for players, and cheer on games around Pensacola."
      />
      <CommunityClient initialPosts={serialized} meId={user.id} />
    </PageShell>
  );
}
