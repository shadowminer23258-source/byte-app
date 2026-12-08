import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { FollowButton } from "@/components/byte/engage";
import { ModBadge, ModMenu } from "@/components/byte/mod";
import { loadAuthorVideos } from "@/lib/byte/atproto";
import { Avatar, Verified } from "@/components/byte/mark";
import { sourcePoster, OFFLINE_FACES } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/u/$handle")({ component: PersonPage });

function PersonPage() {
  const { handle: person } = Route.useParams();
  const { handle, posts, threads, rebyted, rank, verified, toggleVerified, addRemoteVideos } = useByte();
  const [tab, setTab] = useState<"bytes" | "strands" | "rebytes">("bytes");
  useEffect(() => {
    let stop = false;
    void loadAuthorVideos(person)
      .then((videos) => {
        if (!stop) addRemoteVideos(videos);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [person, addRemoteVideos]);
  const face = OFFLINE_FACES[person.toLowerCase()];
  const mine = posts.filter((post) => post.author.toLowerCase() === person.toLowerCase());
  const strands = threads.filter((thread) => !thread.parentId && mine.some((post) => post.id === thread.opId));
  const rebytePosts = posts.filter((post) => post.author === person && rebyted.includes(post.id));
  const shown = tab === "bytes" ? mine : tab === "rebytes" ? rebytePosts : [];

  return (
    <main>
      <div className="flex items-center gap-4">
        <Avatar name={person} className="size-16 text-xl" />
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 truncate text-3xl leading-none font-extrabold tracking-tight">
            {face?.name || person}
            <Verified name={person} />
            <ModBadge name={person} />
          </h1>
          <p className="mt-1 font-semibold">@{person}</p>
        </div>
      </div>
      {face && <p className="mt-4 text-sm leading-relaxed">{face.bio}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {person !== handle && <FollowButton author={person} />}
        {rank === "owner" && (
          <button
            type="button"
            onClick={() => toggleVerified(person)}
            className="tap h-7 rounded-lg bg-violet px-3 text-xs font-extrabold text-white"
          >
            {verified.includes(person) ? "Remove badge" : "Give badge"}
          </button>
        )}
        <ModMenu author={person} />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2">
        {(["strands", "bytes", "rebytes"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              "tap h-11 rounded-full border text-sm font-semibold capitalize",
              tab === item ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint",
            )}
          >
            {item}
          </button>
        ))}
      </div>
      {tab === "strands" ? (
        strands.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No strands yet.</p>
        ) : (
          <ul className="mt-3">
            {strands.map((thread) => (
              <li key={thread.id} className="border-b border-line">
                <Link to="/thread/$threadId" params={{ threadId: thread.id }} className="flex min-h-14 items-center font-semibold">
                  {thread.title}
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing here yet.</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {shown.map((post) => {
            const poster = sourcePoster(post.source);
            return (
              <Link key={post.id} to="/thread/$threadId" params={{ threadId: post.threadId }} className="overflow-hidden rounded-2xl border border-line">
                <span className="relative block aspect-[9/16] bg-void">
                  {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
