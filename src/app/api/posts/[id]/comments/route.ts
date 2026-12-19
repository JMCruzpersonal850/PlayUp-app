import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "post-comment"), 20, 10 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  const { id } = await context.params;
  const post = await prisma.communityPost.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { body?: string };
    const text = body.body?.trim() ?? "";
    if (text.length < 1 || text.length > 500) {
      return NextResponse.json({ error: "Comment must be 1-500 characters" }, { status: 400 });
    }

    const comment = await prisma.postComment.create({
      data: { postId: id, userId: session.id, body: text },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });

    if (post.userId !== session.id) {
      await notifyUser(post.userId, {
        type: "POST_COMMENT",
        title: `${session.name} commented on your post`,
        body: text.slice(0, 140),
        link: "/community",
        email: false,
      });
    }

    return NextResponse.json(
      {
        comment: {
          id: comment.id,
          body: comment.body,
          createdAt: comment.createdAt.toISOString(),
          user: comment.user,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unable to comment:", error);
    return NextResponse.json({ error: "Unable to add comment" }, { status: 500 });
  }
}
