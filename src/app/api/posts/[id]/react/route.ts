import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const post = await prisma.communityPost.findUnique({ where: { id }, select: { id: true } });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { emoji?: string };
    const emoji = (body.emoji ?? "\u{1F525}").trim().slice(0, 8) || "\u{1F525}";

    const existing = await prisma.postReaction.findUnique({
      where: { postId_userId: { postId: id, userId: session.id } },
    });

    if (existing && existing.emoji === emoji) {
      await prisma.postReaction.delete({ where: { id: existing.id } });
      return NextResponse.json({ success: true, reacted: false });
    }
    await prisma.postReaction.upsert({
      where: { postId_userId: { postId: id, userId: session.id } },
      create: { postId: id, userId: session.id, emoji },
      update: { emoji },
    });
    return NextResponse.json({ success: true, reacted: true, emoji });
  } catch (error) {
    console.error("Unable to react to post:", error);
    return NextResponse.json({ error: "Unable to react" }, { status: 500 });
  }
}
