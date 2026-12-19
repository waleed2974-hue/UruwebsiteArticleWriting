import type { Metadata } from "next";
import { Editor } from "@/components/admin/Editor";
import { allCategories } from "@/lib/queries";
import { requireAdminPage } from "@/lib/requireAdmin";

export const metadata: Metadata = { title: "New article" };
export const maxDuration = 300;

export default async function NewArticle() {
  await requireAdminPage();
  return <Editor article={null} categories={await allCategories()} />;
}
