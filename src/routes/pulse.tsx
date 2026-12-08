import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { cn } from "@/lib/cn";
import { formatWhen, type Post, type Thread } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

export const Route = createFileRoute("/pulse")({ component: PulsePage });

function PulsePage() {
  const { posts, threads, liked, rebyted, handle } = useByte();
  const [tab, setTab] = useState<"all" | "strands" | "likes" | "rebytes">("all");
  const likedPosts = useMemo(() => posts.filter((post) => liked.includes(post.id)), [posts, liked]);
  const rebytePosts = useMemo(() => posts.filter((post) => rebyted.includes(post.id)), [posts, rebyted]);
  const strandPosts = useMemo(
    () =>
      posts.filter((post) => {
        const thread = threads.find((item) => item.id === post.threadId);
        if (!thread) return false;
        const opening = posts.find((item) => item.id === thread.opId);
        return Boolean(opening?.local) && post.id !== opening?.id && post.author !== handle;
      }),
    [posts, threads, handle],
  );
  const shown =
    tab === "likes" ? likedPosts : tab === "rebytes" ? rebytePosts : tab === "strands" ? strandPosts : [...strandPosts, ...likedPosts, ...rebytePosts];

  return (
    <main>
      <div className="scroll-row flex gap-2 overflow-x-auto">
        {(["all", "strands", "likes", "rebytes"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              "tap h-11 shrink-0 rounded-full border px-4 text-sm font-semibold capitalize transition-colors duration-150",
              tab === item ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint hover:border-violet hover:bg-violet hover:text-white",
            )}
          >
            {item === "all" ? "All" : item === "strands" ? "Strands" : item === "likes" ? "Likes" : "Rebytes"}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nothing in this filter yet.</p>
      ) : (
        <ul className="mt-4">
          {shown.map((post) => (
            <Note key={`${tab}-${post.id}`} post={post} threads={threads} />
          ))}
        </ul>
      )}
    </main>
  );
}

function Note({ post, threads }: { post: Post; threads: Thread[] }) {
  const thread = threads.find((item) => item.id === post.threadId);
  return (
    <li className="border-b border-line">
      <Link to="/thread/$threadId" params={{ threadId: post.threadId }} className="flex min-h-14 items-center justify-between gap-3 py-3">
        <span>
          <span className="block font-semibold">{thread?.title ?? post.caption}</span>
          <span className="mt-1 block text-sm text-muted">{post.author}</span>
        </span>
        <time dateTime={post.createdAt} className="shrink-0 text-sm text-faint" suppressHydrationWarning>
          {formatWhen(post.createdAt)}
        </time>
      </Link>
    </li>
  );
}
