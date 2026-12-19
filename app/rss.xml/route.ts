import { rssResponse } from "@/lib/rss";

export const revalidate = 3600;
export const GET = () => rssResponse(["ur", "en"], "/rss.xml");
