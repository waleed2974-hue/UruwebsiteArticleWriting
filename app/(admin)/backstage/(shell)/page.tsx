import type { Metadata } from "next";
import Link from "next/link";
import { Title, when } from "@/components/admin/bits";
import { Button } from "@/components/ui/button";
import { scheduled, topWeek } from "@/lib/admin/data";
import { pendingCount } from "@/lib/queries";
import { requireAdminPage } from "@/lib/requireAdmin";
import { todaysViews } from "@/lib/views";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview() {
  await requireAdminPage();
  const [views, top, pending, queue] = await Promise.all([todaysViews(), topWeek(), pendingCount(), scheduled()]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Overview</h1>
        <Button asChild variant="solid"><Link href="/articles/new">Write an article</Link></Button>
      </div>
      <p className="mt-6 text-lg">
        Articles were opened <strong>{views}</strong> {views === 1 ? "time" : "times"} today (counted from midnight UTC).{" "}
        {pending ? <Link href="/comments" className="text-accent underline">{pending} {pending === 1 ? "comment is" : "comments are"} waiting for approval</Link> : "No comments are waiting."}
      </p>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="top">
          <h2 id="top" className="text-xl font-semibold">Most read in the last 7 days</h2>
          {top.length ? (
            <table className="mt-2">
              <thead><tr><th scope="col">Article</th><th scope="col">Views</th></tr></thead>
              <tbody>{top.map((a) => <tr key={a.id}><td><a className="text-accent hover:underline" href={`/articles/${a.id}/edit`}><Title a={a} /></a></td><td className="tabular-nums">{a.views}</td></tr>)}</tbody>
            </table>
          ) : <p className="mt-3 text-muted">No views recorded yet.</p>}
        </section>
        <section aria-labelledby="queue">
          <h2 id="queue" className="text-xl font-semibold">Scheduled</h2>
          {queue.length ? (
            <table className="mt-2">
              <thead><tr><th scope="col">Article</th><th scope="col">Goes live (Pakistan time)</th></tr></thead>
              <tbody>{queue.map((a) => <tr key={a.id}><td><a className="text-accent hover:underline" href={`/articles/${a.id}/edit`}><Title a={a} /></a></td><td>{when(a.publishAt)}</td></tr>)}</tbody>
            </table>
          ) : <p className="mt-3 text-muted">Nothing is scheduled. Set a publish time in the editor to queue an article.</p>}
        </section>
      </div>
    </>
  );
}
