import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { allCategories } from "@/lib/queries";
import { requireAdminPage } from "@/lib/requireAdmin";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdminPage();
  return (
    <>
      <h1 className="text-3xl font-semibold">Categories</h1>
      <CategoryManager items={await allCategories()} />
    </>
  );
}
