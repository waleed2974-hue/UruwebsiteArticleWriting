"use client";
import { useId, useState } from "react";
import { uploadImage } from "@/lib/admin/actions";
import { cn } from "@/lib/utils";

/** Choose or drop an image. It is converted to WebP and stored, then its address is returned. */
export function ImageDrop({ label, onUploaded }: { label: string; onUploaded: (url: string) => void }) {
  const id = useId();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("file", file);
    try {
      const r = await uploadImage(form);
      if (r.ok) onUploaded(r.url);
      else setError(r.error);
    } catch {
      setError("The upload failed. The image may be larger than 4 MB, or you may have been signed out.");
    }
    setBusy(false);
  };
  return (
    <div>
      <label
        htmlFor={id}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send(e.dataTransfer.files[0]); }}
        className={cn("flex min-h-20 items-center justify-center rounded border-2 border-dashed border-muted p-3 text-center text-sm has-focus-visible:outline-3 has-focus-visible:outline-accent", over && "border-accent bg-surface")}
      >
        {busy ? "Uploading" : label}
        <input id={id} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p role="alert" className="text-sm text-danger">{error}</p>
    </div>
  );
}
