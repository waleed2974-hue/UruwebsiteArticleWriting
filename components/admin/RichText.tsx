"use client";
import { Extension } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { AlignCenter, AlignLeft, AlignRight, Bold, Heading2, Heading3, ImagePlus, Italic, Link as LinkIcon, List, ListOrdered, PilcrowLeft, PilcrowRight, Quote, Redo2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { dirOf, type Lang } from "@/lib/lang";
import { cn } from "@/lib/utils";
import { cleanPaste } from "./cleanPaste";
import { ImageDrop } from "./ImageDrop";

/** Lets one paragraph run the other way, for example an English quotation in an Urdu article. */
const Direction = Extension.create({
  name: "direction",
  addGlobalAttributes: () => [
    { types: ["paragraph", "heading", "blockquote", "bulletList", "orderedList"], attributes: { dir: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("dir"), renderHTML: (a: Record<string, unknown>) => (a.dir ? { dir: a.dir } : {}) } } },
  ],
});

export function RichText({ lang, value, label, onChange }: { lang: Lang; value: string; label: string; onChange: (html: string) => void }) {
  const change = useRef(onChange);
  useEffect(() => void (change.current = onChange));
  // What the editor last reported, to tell our own changes from text arriving from outside.
  const emitted = useRef(value);
  const [imageOpen, setImageOpen] = useState(false);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Image,
      Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] }),
      TextAlign.configure({ types: ["paragraph", "heading"], alignments: ["left", "center", "right"], defaultAlignment: "" }),
      Placeholder.configure({ placeholder: lang === "ur" ? "یہاں لکھیں" : "Write here" }),
      Direction,
    ],
    content: value,
    editorProps: {
      attributes: { class: "prose", lang, dir: dirOf(lang), "aria-label": label, role: "textbox", "aria-multiline": "true" },
      transformPastedHTML: cleanPaste,
      handleDrop: (_v, e) => {
        if (!(e as DragEvent).dataTransfer?.files.length) return false;
        // The image form asks for the description that blind readers need.
        e.preventDefault();
        setImageOpen(true);
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      emitted.current = editor.isEmpty ? "" : editor.getHTML();
      change.current(emitted.current);
    },
  });

  useEffect(() => {
    if (!editor || value === emitted.current) return;
    emitted.current = value;
    editor.commands.setContent(value, false);
  }, [editor, value]);

  if (!editor) return <div className="panel min-h-96" />;
  return (
    <div className="panel">
      <Toolbar editor={editor} onImage={() => setImageOpen(!imageOpen)} imageOpen={imageOpen} />
      {imageOpen && <ImageForm onCancel={() => setImageOpen(false)} onInsert={(src, alt) => { editor.chain().focus().setImage({ src, alt }).run(); setImageOpen(false); }} />}
      <EditorContent editor={editor} />
    </div>
  );
}

function ImageForm({ onInsert, onCancel }: { onInsert: (src: string, alt: string) => void; onCancel: () => void }) {
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  return (
    <div className="space-y-3 border-b border-line bg-surface p-4" role="group" aria-label="Insert image">
      {url ? <p className="text-sm">Image uploaded. Describe it for readers who cannot see it.</p> : <ImageDrop label="Drop an image here, or click to choose one" onUploaded={setUrl} />}
      <label className="block text-sm">Image description<input className="field mt-1" dir="auto" value={alt} onChange={(e) => setAlt(e.target.value)} /></label>
      <div className="flex gap-2">
        <Button variant="solid" disabled={!url || !alt.trim()} onClick={() => onInsert(url, alt.trim())}>Insert image</Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function Toolbar({ editor, onImage, imageOpen }: { editor: Editor; onImage: () => void; imageOpen: boolean }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }), ul: e.isActive("bulletList"), ol: e.isActive("orderedList"), quote: e.isActive("blockquote"), link: e.isActive("link"),
      left: e.isActive({ textAlign: "left" }), center: e.isActive({ textAlign: "center" }), right: e.isActive({ textAlign: "right" }), rtl: e.isActive({ dir: "rtl" }), ltr: e.isActive({ dir: "ltr" }),
    }),
  });
  const b = (label: string, icon: ReactNode, run: () => void, active?: boolean) => (
    <Button aria-label={label} title={label} aria-pressed={active} className={cn("px-2", active && "bg-accent text-on-accent hover:bg-accent")} onClick={run}>{icon}</Button>
  );
  const c = () => editor.chain().focus();
  const setDir = (dir: "rtl" | "ltr", active: boolean) => c().updateAttributes("paragraph", { dir: active ? null : dir }).updateAttributes("heading", { dir: active ? null : dir }).run();
  const link = () => {
    const old = editor.getAttributes("link").href as string | undefined;
    const href = prompt("Link address. Leave empty to remove the link.", old ?? "https://")?.trim();
    if (href === undefined) return;
    if (!href || href === "https://") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href }).run();
  };
  return (
    <div role="toolbar" aria-label="Formatting" className="sticky top-[5.75rem] z-10 flex flex-wrap border-b border-line bg-bg p-1">
      {b("Bold", <Bold aria-hidden />, () => c().toggleBold().run(), on.bold)}
      {b("Italic", <Italic aria-hidden />, () => c().toggleItalic().run(), on.italic)}
      {b("Heading", <Heading2 aria-hidden />, () => c().toggleHeading({ level: 2 }).run(), on.h2)}
      {b("Subheading", <Heading3 aria-hidden />, () => c().toggleHeading({ level: 3 }).run(), on.h3)}
      {b("Bulleted list", <List aria-hidden />, () => c().toggleBulletList().run(), on.ul)}
      {b("Numbered list", <ListOrdered aria-hidden />, () => c().toggleOrderedList().run(), on.ol)}
      {b("Quotation", <Quote aria-hidden />, () => c().toggleBlockquote().run(), on.quote)}
      {b("Link", <LinkIcon aria-hidden />, link, on.link)}
      {b("Image", <ImagePlus aria-hidden />, onImage, imageOpen)}
      {b("Align left", <AlignLeft aria-hidden />, () => c().setTextAlign("left").run(), on.left)}
      {b("Align centre", <AlignCenter aria-hidden />, () => c().setTextAlign("center").run(), on.center)}
      {b("Align right", <AlignRight aria-hidden />, () => c().setTextAlign("right").run(), on.right)}
      {b("Right-to-left paragraph", <PilcrowLeft aria-hidden />, () => setDir("rtl", on.rtl), on.rtl)}
      {b("Left-to-right paragraph", <PilcrowRight aria-hidden />, () => setDir("ltr", on.ltr), on.ltr)}
      {b("Undo", <Undo2 aria-hidden />, () => c().undo().run())}
      {b("Redo", <Redo2 aria-hidden />, () => c().redo().run())}
    </div>
  );
}
