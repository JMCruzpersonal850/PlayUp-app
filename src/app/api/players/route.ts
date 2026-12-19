import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const sport = (searchParams.get("sport") ?? "").trim();

  const [blocks, users] = await Promise.all([
    prisma.block.findMany({
      where: { OR: [{ blockerId: session.id }, { blockedId: session.id }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.user.findMany({
      where: {
        id: { not: session.id },
        isSuspended: false,
        profileVisibility: "PUBLIC",
        onboardingCompleted: true,
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { city: { contains: q } },
                { bio: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        city: true,
        state: true,
        bio: true,
        favoriteSports: true,
        skillLevels: true,
      },
      orderBy: { name: "asc" },
      take: 60,
    }),
  ]);

  const blockedIds = new Set(
    blocks.flatMap((block) => [block.blockerId, block.blockedId]),
  );

  const players = users
    .filter((user) => !blockedIds.has(user.id))
    .map((user) => {
      let sports: string[] = [];
      try {
        sports = JSON.parse(user.favoriteSports) as string[];
      } catch {
        sports = [];
      }
      return {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || null,
        city: user.city,
        state: user.state,
        bio: user.bio,
        favoriteSports: Array.isArray(sports) ? sports : [],
      };
    })
    .filter((player) => (sport ? player.favoriteSports.includes(sport) : true));

  return NextResponse.json({ players });
}
