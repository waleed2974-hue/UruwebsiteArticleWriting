"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { deleteCategory, saveCategory } from "@/lib/admin/actions";
import type { Category } from "@/lib/schema";
import { useRun } from "./useRun";

function Row({ c }: { c?: Category }) {
  const [state, action, busy] = useActionState(saveCategory, null);
  const del = useRun();
  const message = del.error || (state && !state.ok ? state.error : "");
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 border-b border-line py-4">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label className="w-52">Urdu name<input name="nameUr" defaultValue={c?.nameUr} lang="ur" dir="rtl" required maxLength={80} className="field mt-1" /></label>
      <label className="w-52">English name<input name="nameEn" defaultValue={c?.nameEn} required maxLength={80} className="field mt-1" /></label>
      <label className="w-44">Web address<input name="slug" defaultValue={c?.slug} placeholder="from the name" maxLength={80} className="field mt-1" /></label>
      <Button type="submit" variant={c ? "outline" : "solid"} disabled={busy}>{c ? "Save" : "Add category"}</Button>
      {c && <Button variant="danger" disabled={del.busy} aria-label={`Delete ${c.nameEn}`} onClick={() => confirm("Delete this category? Its articles stay, without a category.") && del.run(() => deleteCategory(c.id))}>Delete</Button>}
      <p role="status" className={message ? "w-full text-danger" : ""}>{message || (state?.ok ? "Saved" : "")}</p>
    </form>
  );
}

export function CategoryManager({ items }: { items: Category[] }) {
  return (
    <div className="mt-4">
      {items.map((c) => <Row key={`${c.id}${c.slug}`} c={c} />)}
      <h2 className="mt-8 text-xl font-semibold">New category</h2>
      <Row key={items.length} />
    </div>
  );
}
