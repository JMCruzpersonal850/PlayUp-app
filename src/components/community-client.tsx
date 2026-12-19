"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { MessageCircle, Send, Trash2 } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { Avatar, Badge, EmptyState, ErrorMessage, PrimaryButton, SelectInput, TextArea } from "@/components/ui";
import { SPORTS } from "@/lib/constants";

export type PostItem = {
  id: string;
  body: string;
  sport: string | null;
  createdAt: string;
  user: { id: string; name: string; avatarUrl: string | null; city?: string | null; state?: string | null };
  mine: boolean;
  fromFriend: boolean;
  reactionCount: number;
  reactionSummary: Array<{ emoji: string; count: number }>;
  myReaction: string | null;
  comments: Array<{
    id: string;
    body: string;
    createdAt: string;
    user: { id: string; name: string; avatarUrl: string | null };
  }>;
};

const REACTIONS = ["\u{1F525}", "\u{1F44F}", "\u{1F3C0}", "\u{1F4AA}"];

export function CommunityClient({ initialPosts, meId }: { initialPosts: PostItem[]; meId: string }) {
  const [posts, setPosts] = useState(initialPosts);
  const [body, setBody] = useState("");
  const [sport, setSport] = useState("");
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"all" | "friends" | "mine">("all");

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim().length < 2) {
      setError("Write a little more before posting.");
      return;
    }
    setPosting(true);
    setError("");
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim(), sport: sport || undefined }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; post?: PostItem };
      if (!response.ok || !data.post) {
        setError(data.error ?? "Unable to publish post");
        return;
      }
      setPosts((current) => [data.post!, ...current]);
      setBody("");
    } catch {
      setError("Unable to publish post. Check your connection.");
    } finally {
      setPosting(false);
    }
  }

  async function react(postId: string, emoji: string) {
    setError("");
    try {
      const response = await fetch(`/api/posts/${postId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; reacted?: boolean };
      if (!response.ok) {
        setError(data.error ?? "Unable to react");
        return;
      }
      setPosts((current) =>
        current.map((post) => {
          if (post.id !== postId) return post;
          const had = post.myReaction === emoji;
          const nextSummary = new Map(post.reactionSummary.map((item) => [item.emoji, item.count]));
          if (had) {
            const remaining = (nextSummary.get(emoji) ?? 1) - 1;
            if (remaining > 0) nextSummary.set(emoji, remaining);
            else nextSummary.delete(emoji);
          } else {
            if (post.myReaction) {
              const previous = (nextSummary.get(post.myReaction) ?? 1) - 1;
              if (previous > 0) nextSummary.set(post.myReaction, previous);
              else nextSummary.delete(post.myReaction);
            }
            nextSummary.set(emoji, (nextSummary.get(emoji) ?? 0) + 1);
          }
          return {
            ...post,
            myReaction: had ? null : emoji,
            reactionCount: Math.max(0, post.reactionCount + (had ? -1 : 1)),
            reactionSummary: [...nextSummary.entries()].map(([key, count]) => ({ emoji: key, count })),
          };
        }),
      );
    } catch {
      setError("Unable to react. Try again.");
    }
  }

  async function submitComment(postId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = (commentDrafts[postId] ?? "").trim();
    if (!text) return;
    setError("");
    try {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        comment?: PostItem["comments"][number];
      };
      if (!response.ok || !data.comment) {
        setError(data.error ?? "Unable to comment");
        return;
      }
      setPosts((current) =>
        current.map((post) =>
          post.id === postId ? { ...post, comments: [...post.comments, data.comment!] } : post,
        ),
      );
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
    } catch {
      setError("Unable to comment. Try again.");
    }
  }

  async function removePost(postId: string) {
    try {
      const response = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Unable to delete post");
        return;
      }
      setPosts((current) => current.filter((post) => post.id !== postId));
    } catch {
      setError("Unable to delete post. Try again.");
    }
  }

  const visible = posts.filter((post) =>
    filter === "friends" ? post.fromFriend || post.mine : filter === "mine" ? post.mine : true,
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="space-y-5">
        <form onSubmit={submitPost} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <label htmlFor="post-body" className="text-sm font-semibold text-slate-900">
            Share a pickup update
          </label>
          <TextArea
            id="post-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Looking for a fifth for Thursday hoops at Roger Scott? Or share how your run went..."
            className="mt-2"
            maxLength={1000}
            rows={3}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <SelectInput
              aria-label="Sport tag"
              value={sport}
              onChange={(event) => setSport(event.target.value)}
              className="w-auto flex-1 sm:flex-none"
            >
              <option value="">No sport tag</option>
              {SPORTS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectInput>
            <PrimaryButton type="submit" disabled={posting} className="ml-auto">
              <Send className="h-4 w-4" /> {posting ? "Posting..." : "Post"}
            </PrimaryButton>
          </div>
          <ErrorMessage message={error} />
        </form>

        <div className="flex gap-2">
          {(
            [
              ["all", "All posts"],
              ["friends", "Friends & you"],
              ["mine", "Your posts"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                filter === value ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            title="No posts here yet"
            description="Share a pickup update, celebrate a win, or ask for players."
          />
        ) : (
          visible.map((post) => (
            <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={post.user.name} src={post.user.avatarUrl} size="sm" />
                  <div>
                    <Link href={`/players/${post.user.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                      {post.user.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {post.user.city ? `${post.user.city}${post.user.state ? `, ${post.user.state}` : ""} · ` : ""}
                      {new Date(post.createdAt).toLocaleString("en-US", {
                        timeZone: "America/Chicago",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {post.sport ? <Badge tone="blue">{post.sport}</Badge> : null}
                  {post.fromFriend && !post.mine ? <Badge tone="emerald">Friend</Badge> : null}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-800">{post.body}</p>

              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {REACTIONS.map((emoji) => {
                  const active = post.myReaction === emoji;
                  const count = post.reactionSummary.find((item) => item.emoji === emoji)?.count ?? 0;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => react(post.id, emoji)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition ${
                        active ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-200"
                      }`}
                    >
                      <span>{emoji}</span>
                      {count > 0 ? <span className="text-xs font-semibold text-slate-600">{count}</span> : null}
                    </button>
                  );
                })}
                <span className="ml-auto text-xs text-slate-500">
                  <MessageCircle className="mr-1 inline h-3.5 w-3.5" />
                  {post.comments.length} comment{post.comments.length === 1 ? "" : "s"}
                </span>
              </div>

              {post.comments.length > 0 ? (
                <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                  {post.comments.map((comment) => (
                    <li key={comment.id} className="flex items-start gap-2">
                      <Avatar name={comment.user.name} src={comment.user.avatarUrl} size="sm" />
                      <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <Link href={`/players/${comment.user.id}`} className="text-xs font-semibold text-slate-800 hover:text-blue-600">
                            {comment.user.name}
                          </Link>
                          <span className="text-[10px] text-slate-400">
                            {new Date(comment.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700">{comment.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}

              <form onSubmit={(event) => submitComment(post.id, event)} className="mt-3 flex gap-2">
                <input
                  value={commentDrafts[post.id] ?? ""}
                  onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                  placeholder="Add a comment..."
                  aria-label={`Comment on ${post.user.name}'s post`}
                  maxLength={500}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="submit"
                  disabled={!(commentDrafts[post.id] ?? "").trim()}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Reply
                </button>
              </form>

              {!post.mine ? (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <ReportButton targetType="POST" targetId={post.id} />
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">Posted by you</span>
                  <button
                    type="button"
                    onClick={() => removePost(post.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete post
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </div>

      <aside className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Community guidelines</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>Be welcoming to players of every skill level.</li>
            <li>No harassment, hate speech, or spam.</li>
            <li>Report anything that feels unsafe — admins review reports.</li>
            <li>Meet at public parks and keep games fun and fair.</li>
          </ul>
          <Link href="/safety" className="mt-3 inline-flex text-sm font-semibold text-blue-600 hover:underline">
            Safety center
          </Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Find your crew</h2>
          <p className="mt-2 text-sm text-slate-600">Follow players and teams to see more of their games and updates.</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
            <Link href="/players" className="text-blue-600 hover:underline">Players</Link>
            <Link href="/teams" className="text-blue-600 hover:underline">Teams</Link>
            <Link href="/friends" className="text-blue-600 hover:underline">Friends</Link>
          </div>
        </div>
        <span className="hidden">{meId}</span>
      </aside>
    </div>
  );
}
