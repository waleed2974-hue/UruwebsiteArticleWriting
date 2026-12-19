"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteImage } from "@/lib/admin/actions";
import { ImageDrop } from "./ImageDrop";
import { useRun } from "./useRun";

export function MediaLibrary({ items }: { items: { url: string; size: number; name: string }[] }) {
  const router = useRouter();
  const { busy, error, run } = useRun();
  const [copied, setCopied] = useState("");
  return (
    <>
      <div className="mt-6 max-w-xl"><ImageDrop label="Drop an image here, or click to choose one" onUploaded={() => router.refresh()} /></div>
      <p role="alert" className="mt-3 text-danger">{error}</p>
      {!items.length && <p className="py-10 text-muted">No images yet.</p>}
      <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.url}>
            <div className="relative aspect-[3/2] bg-surface"><Image src={i.url} alt={i.name} fill sizes="25vw" className="object-contain" /></div>
            <p className="truncate text-sm">{i.name}, {Math.max(1, Math.round(i.size / 1024))} KB</p>
            <div className="mt-1 flex gap-2">
              <Button variant="outline" aria-label={`Copy address of ${i.name}`} onClick={async () => { await navigator.clipboard.writeText(i.url); setCopied(i.url); }}>{copied === i.url ? "Copied" : "Copy address"}</Button>
              <Button variant="danger" disabled={busy} aria-label={`Delete ${i.name}`} onClick={() => confirm("Delete this image? This cannot be undone.") && run(() => deleteImage(i.url), () => router.refresh())}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
