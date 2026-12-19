import { revalidateTag } from "next/cache";
import { cronAllowed } from "@/lib/cron";
import { fail, json } from "@/lib/request";
import { syncViews } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!cronAllowed(req)) return fail("unauthorized", 401);
  const synced = await syncViews();
  revalidateTag("popular");
  return json({ synced });
}
