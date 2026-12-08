import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { fetchThread, type RemoteVideo } from "@/lib/byte/atproto";
import { ClipView } from "@/components/byte/clip-view";
import { FollowButton, LikeButton, RebyteButton } from "@/components/byte/engage";
import { ModMenu } from "@/components/byte/mod";
import { AuthorName, Avatar } from "@/components/byte/mark";
import { boardById, formatWhen, postsInThread, replyLabel } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

export const Route = createFileRoute("/thread/$threadId")({ component: ThreadPage });

function ThreadPage() {
  const { threadId } = Route.useParams();
  const { threads, posts, openComposer, removePost, setFilters, rebyted, handle } = useByte();
  const navigate = useNavigate();
  const thread = threads.find((item) => item.id === threadId);

  if (!thread) {
    return (
      <main>
        <h1 className="text-4xl font-extrabold tracking-tight">Byte missing</h1>
        <p className="mt-2 text-sm text-muted">That byte is not on this phone.</p>
        <Link to="/" className="mt-5 inline-flex h-11 items-center text-sm font-semibold text-fg">
          Back to the loop
        </Link>
      </main>
    );
  }

  const board = boardById(thread.boardId);
  const ordered = postsInThread(posts, thread.id);
  const op = ordered.find((post) => post.id === thread.opId) ?? ordered[0];
  const replies = ordered.filter((post) => post.id !== op?.id);

  return (
    <main>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setFilters({ boardId: thread.boardId, q: "" });
            void navigate({ to: "/boards" });
          }}
          className="tap h-8 rounded-lg bg-violet px-3 text-xs font-extrabold tracking-tight text-white"
        >
          {board?.name}
        </button>
      </div>
      <h1 className="mt-2 text-4xl leading-tight font-extrabold tracking-tight">{thread.title}</h1>

      {op && (
        <div className="relative mt-5">
          {replies.length > 0 && <span className="strand-line absolute top-5 bottom-6 left-[17px]" aria-hidden="true" />}
          <section>
            <div className="flex items-center gap-3">
              <Link to={op.author === handle ? "/you" : "/u/$handle"} params={op.author === handle ? undefined : { handle: op.author }}>
                <Avatar name={op.author} className="relative z-10" />
              </Link>
              <p className="min-w-0 text-sm">
                <AuthorName name={op.author} />
                <span className="text-muted"> </span>
                <time dateTime={op.createdAt} className="text-muted" suppressHydrationWarning>
                  {formatWhen(op.createdAt)}
                </time>
              </p>
              <FollowButton author={op.author} />
              <ModMenu author={op.author} postId={op.id} />
            </div>
            <div className="mt-3 pl-12">
              {rebyted.includes(op.id) && (
                <p className="mb-2 text-sm font-semibold text-mint">you rebyted</p>
              )}
              <ClipView source={op.source} label={thread.title} tall controls />
              {op.caption && <p className="mt-3 text-sm leading-relaxed">{op.caption}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {op.local && (
                  <button
                    type="button"
                    onClick={() => {
                      removePost(op.id);
                      void navigate({ to: "/" });
                    }}
                    className="tap h-11 rounded-full px-3 text-sm text-muted"
                  >
                    Remove
                  </button>
                )}
                <RebyteButton post={op} overlay />
                <LikeButton post={op} overlay />
                <button
                  type="button"
                  onClick={() => openComposer({ mode: "substrand", threadId: thread.id, postId: op.id, boardId: thread.boardId })}
                  className="tap h-8 rounded-lg bg-white px-3 text-xs font-extrabold text-[#0d0814]"
                >
                  Reply
                </button>
              </div>
              <SubStrands threads={threads} posts={posts} postId={op.id} />
            </div>
          </section>

          <div className="mt-6 flex items-center justify-between gap-3 pl-12">
            <h2 className="text-xl font-bold">{replyLabel(replies.length)}</h2>
            <button
              type="button"
              onClick={() => openComposer({ mode: "reply", threadId: thread.id })}
              className="tap h-11 rounded-full bg-pink px-4 text-sm font-bold text-white"
            >
              Add byte to strand
            </button>
          </div>

          {replies.length === 0 ? (
            <p className="mt-4 pl-12 text-sm text-muted">No replies yet. The next one has to be a video.</p>
          ) : (
            <ol className="mt-4 flex flex-col gap-5">
              {replies.map((post) => (
                <li key={post.id}>
                  <div className="flex items-center gap-3">
                    <Link to={post.author === handle ? "/you" : "/u/$handle"} params={post.author === handle ? undefined : { handle: post.author }}>
                      <Avatar name={post.author} className="relative z-10" />
                    </Link>
                    <p className="min-w-0 flex-1 text-sm">
                      <AuthorName name={post.author} />
                      <span className="text-muted"> </span>
                      <time dateTime={post.createdAt} className="text-muted" suppressHydrationWarning>
                        {formatWhen(post.createdAt)}
                      </time>
                    </p>
                    <FollowButton author={post.author} compact />
                    {post.local && (
                      <button
                        type="button"
                        onClick={() => removePost(post.id)}
                        className="tap h-11 rounded-full px-3 text-sm text-muted"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="mt-3 pl-12">
                    {rebyted.includes(post.id) && <p className="mb-2 text-sm font-semibold text-mint">you rebyted</p>}
                    <div className="overflow-hidden rounded-2xl">
                      <ClipView source={post.source} label={`Reply by ${post.author}`} tall controls />
                    </div>
                    {post.caption && <p className="mt-3 text-sm leading-relaxed text-fg">{post.caption}</p>}
                    <div className="mt-1 flex items-center gap-1">
                      <RebyteButton post={post} overlay />
                      <LikeButton post={post} overlay />
                      <button
                        type="button"
                        onClick={() => openComposer({ mode: "substrand", threadId: thread.id, postId: post.id, boardId: thread.boardId })}
                        className="tap h-8 rounded-lg bg-white px-3 text-xs font-extrabold text-[#0d0814]"
                      >
                        Reply
                      </button>
                    </div>
                    <SubStrands threads={threads} posts={posts} postId={post.id} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {op?.atUri && <NetworkThread uri={op.atUri} />}
    </main>
  );
}

function NetworkThread({ uri }: { uri: string }) {
  const [rows, setRows] = useState<RemoteVideo[]>([]);
  useEffect(() => {
    let stop = false;
    void fetchThread(uri)
      .then((replies) => {
        if (!stop) setRows(replies);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [uri]);
  if (!rows.length) return null;
  return (
    <section className="mt-6 border-l-2 border-violet pl-3">
      <h2 className="text-sm font-bold">Strand</h2>
      <ul className="mt-3 flex flex-col gap-4">
        {rows.map((row) => (
          <li key={row.uri}>
            <p className="mb-2 text-sm font-semibold">@{row.author}</p>
            <ClipView
              source={{ kind: "file", src: row.playlist, poster: row.thumb, seconds: 15 }}
              label={`Reply by ${row.author}`}
              tall
              controls
            />
            {row.text && <p className="mt-2 text-sm text-muted">{row.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SubStrands({
  threads,
  posts,
  postId,
}: {
  threads: ReturnType<typeof useByte>["threads"];
  posts: ReturnType<typeof useByte>["posts"];
  postId: string;
}) {
  const kids = threads.filter((item) => item.fromPostId === postId);
  if (!kids.length) return null;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {kids.map((item) => {
        const bytes = posts.filter((post) => post.threadId === item.id).length;
        return (
          <li key={item.id}>
            <Link
              to="/thread/$threadId"
              params={{ threadId: item.id }}
              className="tap flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2"
            >
              <span>
                <span className="block text-sm font-extrabold">{item.title}</span>
                <span className="text-xs text-muted">{bytes} {bytes === 1 ? "byte" : "bytes"}</span>
              </span>
              <span className="text-xs font-bold text-violet">Open</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
