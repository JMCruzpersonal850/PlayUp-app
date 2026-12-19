export const postInclude = {
  user: { select: { id: true, name: true, avatarUrl: true, city: true, state: true } },
  reactions: { select: { id: true, userId: true, emoji: true } },
  comments: {
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" as const },
    take: 50,
  },
} as const;

export function serializePostFor(
  post: {
    id: string;
    body: string;
    sport: string | null;
    createdAt: Date;
    userId: string;
    user: { id: string; name: string; avatarUrl: string | null; city: string | null; state: string | null };
    reactions: Array<{ id: string; userId: string; emoji: string }>;
    comments: Array<{
      id: string;
      body: string;
      createdAt: Date;
      user: { id: string; name: string; avatarUrl: string | null };
    }>;
  },
  viewerId: string,
  friendIds: Set<string>,
) {
  const summary = new Map<string, number>();
  for (const reaction of post.reactions) {
    summary.set(reaction.emoji, (summary.get(reaction.emoji) ?? 0) + 1);
  }
  return {
    id: post.id,
    body: post.body,
    sport: post.sport,
    createdAt: post.createdAt.toISOString(),
    user: post.user,
    mine: post.userId === viewerId,
    fromFriend: friendIds.has(post.userId),
    reactionCount: post.reactions.length,
    reactionSummary: [...summary.entries()].map(([emoji, count]) => ({ emoji, count })),
    myReaction: post.reactions.find((reaction) => reaction.userId === viewerId)?.emoji ?? null,
    comments: post.comments.map((comment) => ({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      user: comment.user,
    })),
  };
}
