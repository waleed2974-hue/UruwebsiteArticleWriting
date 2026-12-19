import type { Metadata } from "next";
import { ModerationQueue } from "@/components/admin/ModerationQueue";
import { listComments } from "@/lib/admin/data";
import { requireAdminPage } from "@/lib/requireAdmin";
import { getBannedHashes } from "@/lib/settings";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Comments" };
const TABS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"]] as const;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdminPage();
  const { status } = await searchParams;
  const active = TABS.find(([s]) => s === status)?.[0] ?? "pending";
  const [rows, banned] = await Promise.all([listComments(active), getBannedHashes()]);
  return (
    <>
      <h1 className="text-3xl font-semibold">Comments</h1>
      <nav aria-label="Filter comments" className="mt-4 flex gap-1 border-b border-line">
        {TABS.map(([s, label]) => <a key={s} href={`/comments?status=${s}`} aria-current={s === active ? "page" : undefined} className={cn("inline-flex min-h-11 items-center border-b-4 px-4", s === active ? "border-accent font-semibold" : "border-transparent hover:border-line")}>{label}</a>)}
      </nav>
      <ModerationQueue rows={rows} banned={banned} />
    </>
  );
}
