import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Editor } from "@/components/admin/Editor";
import { db } from "@/lib/db";
import { allCategories } from "@/lib/queries";
import { requireAdminPage } from "@/lib/requireAdmin";
import { articles } from "@/lib/schema";

export const metadata: Metadata = { title: "Edit article" };
export const maxDuration = 300;

export default async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = z.uuid().safeParse((await params).id);
  const article = id.success ? await db().query.articles.findFirst({ where: eq(articles.id, id.data) }) : undefined;
  if (!article) notFound();
  return <Editor article={article} categories={await allCategories()} />;
}
