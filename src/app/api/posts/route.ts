import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { postInclude, serializePostFor } from "@/lib/community";
import { notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { postSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const [blocks, friendships, posts] = await Promise.all([
    prisma.block.findMany({
      where: { OR: [{ blockerId: session.id }, { blockedId: session.id }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.friendship.findMany({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: session.id }, { addresseeId: session.id }],
      },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.communityPost.findMany({
      include: postInclude,
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const hidden = new Set(blocks.flatMap((block) => [block.blockerId, block.blockedId]));
  const friendIds = new Set(
    friendships.map((friendship) =>
      friendship.requesterId === session.id ? friendship.addresseeId : friendship.requesterId,
    ),
  );

  return NextResponse.json({
    posts: posts
      .filter((post) => !hidden.has(post.userId))
      .map((post) => serializePostFor(post, session.id, friendIds)),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "community-post"), 10, 10 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid post" },
        { status: 400 },
      );
    }

    const post = await prisma.communityPost.create({
      data: {
        userId: session.id,
        body: parsed.data.body,
        sport: parsed.data.sport || null,
      },
      include: postInclude,
    });

    const friendships = await prisma.friendship.findMany({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: session.id }, { addresseeId: session.id }],
      },
      select: { requesterId: true, addresseeId: true },
    });
    const friendIds = new Set(
      friendships
        .map((friendship) =>
          friendship.requesterId === session.id ? friendship.addresseeId : friendship.requesterId,
        )
        .filter((id) => id !== session.id),
    );
    if (friendIds.size > 0) {
      await notifyUsers([...friendIds], {
        type: "FRIEND_POST",
        title: `${session.name} posted an update`,
        body: parsed.data.body.slice(0, 140),
        link: "/community",
        email: false,
      });
    }

    return NextResponse.json(
      { post: serializePostFor(post, session.id, friendIds) },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unable to create post:", error);
    return NextResponse.json({ error: "Unable to publish post" }, { status: 500 });
  }
}
