import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { friendRequestSchema } from "@/lib/validations";

const playerSelect = {
  select: { id: true, name: true, avatarUrl: true, city: true, state: true, favoriteSports: true },
};

function serializeFriendship(friendship: {
  id: string;
  status: string;
  requesterId: string;
  addresseeId: string;
  createdAt: Date;
  respondedAt: Date | null;
  requester: { id: string; name: string; avatarUrl: string | null; city: string | null; state: string | null; favoriteSports: string };
  addressee: { id: string; name: string; avatarUrl: string | null; city: string | null; state: string | null; favoriteSports: string };
}) {
  return {
    id: friendship.id,
    status: friendship.status,
    requesterId: friendship.requesterId,
    addresseeId: friendship.addresseeId,
    createdAt: friendship.createdAt.toISOString(),
    respondedAt: friendship.respondedAt?.toISOString() ?? null,
    requester: friendship.requester,
    addressee: friendship.addressee,
  };
}

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const [friendships, blocks] = await Promise.all([
    prisma.friendship.findMany({
      where: { OR: [{ requesterId: session.id }, { addresseeId: session.id }] },
      include: { requester: playerSelect, addressee: playerSelect },
      orderBy: { createdAt: "desc" },
    }),
    prisma.block.findMany({
      where: { OR: [{ blockerId: session.id }, { blockedId: session.id }] },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const serialized = friendships.map(serializeFriendship);
  return NextResponse.json({
    friends: serialized.filter((friendship) => friendship.status === "ACCEPTED"),
    incoming: serialized.filter(
      (friendship) => friendship.status === "PENDING" && friendship.addresseeId === session.id,
    ),
    outgoing: serialized.filter(
      (friendship) => friendship.status === "PENDING" && friendship.requesterId === session.id,
    ),
    blockedUserIds: blocks.map((block) =>
      block.blockerId === session.id ? block.blockedId : block.blockerId,
    ),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = friendRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a player to add" }, { status: 400 });
    }

    const target = parsed.data.userId
      ? await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, name: true, isSuspended: true } })
      : await prisma.user.findUnique({ where: { email: parsed.data.email!.toLowerCase() }, select: { id: true, name: true, isSuspended: true } });

    if (!target || target.isSuspended) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }
    if (target.id === session.id) {
      return NextResponse.json({ error: "You cannot add yourself" }, { status: 400 });
    }

    const blocked = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: session.id, blockedId: target.id },
          { blockerId: target.id, blockedId: session.id },
        ],
      },
    });
    if (blocked) {
      return NextResponse.json({ error: "Unable to send a friend request to this player" }, { status: 403 });
    }

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: session.id, addresseeId: target.id },
          { requesterId: target.id, addresseeId: session.id },
        ],
      },
    });

    if (existing) {
      if (existing.status === "ACCEPTED") {
        return NextResponse.json({ error: "You are already friends" }, { status: 400 });
      }
      if (existing.status === "PENDING" && existing.requesterId === session.id) {
        return NextResponse.json({ error: "Friend request already sent" }, { status: 400 });
      }
      if (existing.status === "PENDING" && existing.addresseeId === session.id) {
        // They already asked us: accept their request.
        const accepted = await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: "ACCEPTED", respondedAt: new Date() },
          include: { requester: playerSelect, addressee: playerSelect },
        });
        await notifyUser(target.id, {
          type: "FRIEND_ACCEPTED",
          title: `${session.name} accepted your friend request`,
          link: `/players/${session.id}`,
          email: false,
        });
        return NextResponse.json({ friendship: serializeFriendship(accepted), accepted: true });
      }
      // Previously declined: allow a new request.
      const renewed = await prisma.friendship.update({
        where: { id: existing.id },
        data: {
          requesterId: session.id,
          addresseeId: target.id,
          status: "PENDING",
          respondedAt: null,
          createdAt: new Date(),
        },
        include: { requester: playerSelect, addressee: playerSelect },
      });
      await notifyUser(target.id, {
        type: "FRIEND_REQUEST",
        title: `${session.name} sent you a friend request`,
        link: "/friends",
      });
      return NextResponse.json({ friendship: serializeFriendship(renewed) }, { status: 201 });
    }

    const friendship = await prisma.friendship.create({
      data: { requesterId: session.id, addresseeId: target.id },
      include: { requester: playerSelect, addressee: playerSelect },
    });

    await notifyUser(target.id, {
      type: "FRIEND_REQUEST",
      title: `${session.name} sent you a friend request`,
      link: "/friends",
    });

    return NextResponse.json({ friendship: serializeFriendship(friendship) }, { status: 201 });
  } catch (error) {
    console.error("Unable to send friend request:", error);
    return NextResponse.json({ error: "Unable to send friend request" }, { status: 500 });
  }
}
