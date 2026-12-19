import { list } from "@vercel/blob";
import type { Metadata } from "next";
import Link from "next/link";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { apiValues } from "@/lib/apiKeys";
import { requireAdminPage } from "@/lib/requireAdmin";

export const metadata: Metadata = { title: "Media" };

export default async function MediaPage() {
  await requireAdminPage();
  const token = (await apiValues()).BLOB_READ_WRITE_TOKEN;
  const found = token ? await list({ token, prefix: "images/", limit: 500 }).catch(() => null) : null;
  const items = (found?.blobs ?? []).sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime()).map((b) => ({ url: b.url, size: b.size, name: b.pathname.replace("images/", "") }));
  return (
    <>
      <h1 className="text-3xl font-semibold">Media</h1>
      {found ? <MediaLibrary items={items} /> : <p className="mt-6 max-w-[65ch]">{token ? "Your images could not be loaded. Test" : "Image storage is not set up. Add"} your Vercel Blob token in <Link href="/settings#api-keys" className="text-accent underline">Settings</Link>.</p>}
    </>
  );
}
