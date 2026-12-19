"use client";
import { writtenIn } from "@/lib/original";
import * as Tabs from "@radix-ui/react-tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArticleBody } from "@/components/reader/ArticleBody";
import { Button } from "@/components/ui/button";
import { previewBlocks, saveArticle, translateNow, type ArticleInput } from "@/lib/admin/actions";
import type { Block } from "@/lib/articleBody";
import { dirOf, LANGS, otherLang, type Lang } from "@/lib/lang";
import type { Article, Category } from "@/lib/schema";
import { slugify } from "@/lib/slug";
import { STATUS, when } from "./bits";
import { ImageDrop } from "./ImageDrop";
import { RichText } from "./RichText";

type Form = Omit<ArticleInput, "intent" | "tags" | "publishAt"> & { tags: string; publishAt: string };
const NAME = { ur: "Urdu", en: "English" } as const;
const AUTOSAVE_MS = 10_000;

const toLocal = (d: Date | string | null) => {
  if (!d) return "";
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromArticle = (a: Article | null): Form => ({
  id: a?.id ?? null, originalLang: a?.originalLang ?? "ur", titleUr: a?.titleUr ?? "", titleEn: a?.titleEn ?? "", excerptUr: a?.excerptUr ?? "", excerptEn: a?.excerptEn ?? "", bodyUr: a?.bodyUr ?? "", bodyEn: a?.bodyEn ?? "",
  translationStatus: a?.translationStatus ?? "none", slug: a?.slug ?? "", coverImageUrl: a?.coverImageUrl ?? "", coverAlt: a?.coverAlt ?? "", categoryId: a?.categoryId ?? null, tags: a?.tags.join(", ") ?? "", publishAt: "",
});
const keys = (l: Lang) => (l === "ur" ? ({ title: "titleUr", excerpt: "excerptUr", body: "bodyUr" } as const) : ({ title: "titleEn", excerpt: "excerptEn", body: "bodyEn" } as const));

export function Editor({ article, categories }: { article: Article | null; categories: Category[] }) {
  const [form, setForm] = useState<Form>(() => fromArticle(article));
  const [status, setStatus] = useState(article?.status ?? "draft");
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [tab, setTab] = useState<Lang>(form.originalLang);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const version = useRef(0);
  const saving = useRef(false);

  // The browser's time zone is only known after the page loads.
  useEffect(() => setForm((f) => ({ ...f, publishAt: toLocal(article?.publishAt ?? null) })), [article]);

  const edit = useCallback((p: Partial<Form>) => {
    version.current++;
    setDirty(true);
    setForm((f) => ({ ...f, ...p }));
  }, []);

  const editText = (l: Lang, field: "title" | "excerpt" | "body", value: string) => {
    const p: Partial<Form> = { [keys(l)[field]]: value };
    // A translation changed by hand counts as reviewed.
    if (l !== form.originalLang) {
      const written = writtenIn({ ...form, ...p });
      if (written === l) Object.assign(p, { originalLang: l, translationStatus: "none" });
      else p.translationStatus = "reviewed";
    }
    if (l === "en" && field === "title" && !slugTouched) p.slug = slugify(value);
    edit(p);
  };

  const save = async (intent: ArticleInput["intent"]) => {
    if (saving.current) return;
    saving.current = true;
    const at = version.current;
    setBusy(intent);
    if (intent !== "autosave") setNote(null);
    try {
      const r = await saveArticle({ ...form, intent, tags: form.tags.split(/[,،]/).map((t) => t.trim()).filter(Boolean), publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : null });
      if (!r.ok) setNote({ bad: true, text: r.error });
      else {
        const a = r.article;
        if (!form.id) history.replaceState(null, "", `/articles/${a.id}/edit`);
        setStatus(a.status);
        if (version.current === at) {
          setDirty(false);
          // Autosave leaves the fields alone, so the cursor never jumps.
          setForm((f) => (intent === "autosave" ? { ...f, id: a.id } : { ...fromArticle(a), publishAt: f.publishAt }));
        } else setForm((f) => ({ ...f, id: a.id })); // keep what was typed while saving
        const time = new Date().toLocaleTimeString([], { timeStyle: "short" });
        const done = { autosave: `Draft saved at ${time}`, save: `Saved at ${time}`, schedule: `Scheduled for ${when(a.publishAt)}, Pakistan time`, publish: "Published", unpublish: "Moved back to drafts" }[intent];
        setNote({ bad: Boolean(r.warning), text: r.warning ?? done });
      }
    } catch {
      setNote({ bad: true, text: "Not saved. You may be offline or signed out. Keep this page open and try again." });
    }
    setBusy("");
    saving.current = false;
  };

  // Drafts only: a live article must not change until Update is pressed.
  const latest = useRef(save);
  useEffect(() => void (latest.current = save));
  const worthSaving = dirty && status === "draft" && Boolean(form.titleUr || form.titleEn || form.bodyUr || form.bodyEn);
  useEffect(() => {
    if (!worthSaving) return;
    const t = setInterval(() => void latest.current("autosave"), AUTOSAVE_MS);
    return () => clearInterval(t);
  }, [worthSaving]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const from = writtenIn(form);
  const to = otherLang(from);
  const translate = async () => {
    const o = keys(to);
    if (form.translationStatus === "reviewed" && form[o.body] && form[o.body] !== form[keys(from).body] && !confirm(`Replace the ${NAME[to]} version you edited with a new machine translation?`)) return;
    setBusy("translate");
    setNote(null);
    try {
      const k = keys(from);
      const r = await translateNow({ from, title: form[k.title], excerpt: form[k.excerpt], body: form[k.body] });
      if (!r.ok) setNote({ bad: true, text: r.error });
      else {
        edit({ originalLang: from, [o.title]: r.translation.title, [o.excerpt]: r.translation.excerpt, [o.body]: r.translation.body, translationStatus: "machine", ...(to === "en" && !slugTouched && { slug: slugify(r.translation.title) }) });
        setTab(to);
        setNote({ bad: false, text: `${NAME[to]} version ready. Read it through, edit it if needed, then publish.` });
      }
    } catch {
      setNote({ bad: true, text: "Translation failed. Try again." });
    }
    setBusy("");
  };

  const locked = busy !== "" && busy !== "autosave";
  const live = status === "published";
  return (
    <div>
      <div className="sticky top-0 z-30 -mx-2 bg-bg px-2 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="me-auto text-3xl font-semibold">{form.id ? "Edit article" : "New article"}</h1>
        <p className="text-muted">{STATUS[status]}{dirty && ", unsaved changes"}</p>
        {live && <Button variant="outline" disabled={locked} onClick={() => confirm("Take this article off the site?") && save("unpublish")}>Unpublish</Button>}
        <Button variant="outline" disabled={locked} onClick={translate}>{busy === "translate" ? "Translating" : "Translate now"}</Button>
        {!live && <Button variant="outline" disabled={locked} onClick={() => save("save")}>{busy === "save" ? "Saving" : "Save"}</Button>}
        {!live && form.publishAt && <Button variant="solid" disabled={locked} onClick={() => save("schedule")}>{busy === "schedule" ? "Scheduling" : "Schedule"}</Button>}
        {live ? (
          <Button variant="solid" disabled={locked} onClick={() => save("publish")}>{busy === "publish" ? "Updating" : "Update"}</Button>
        ) : (
          <Button variant={form.publishAt ? "outline" : "solid"} disabled={locked} onClick={() => save("publish")}>{busy === "publish" ? "Publishing" : "Publish"}</Button>
        )}
      </div>
      <p role="status" className={note?.bad ? "mt-2 rounded border-2 border-danger px-3 py-2 font-semibold text-danger" : "min-h-7"}>{note?.text}</p>
      </div>

      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as Lang)} className="mt-2">
        <Tabs.List aria-label="Language version" className="flex gap-1 border-b border-line">
          {LANGS.map((l) => (
            <Tabs.Trigger key={l} value={l} className="min-h-11 border-b-4 border-transparent px-4 data-[state=active]:border-accent data-[state=active]:font-semibold">
              {NAME[l]} version{l === from ? " (original)" : form.translationStatus === "machine" ? " (machine)" : form.translationStatus === "reviewed" ? " (reviewed)" : ""}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {LANGS.map((l) => {
          const k = keys(l);
          return (
            <Tabs.Content key={l} value={l} className="pt-4">
              <div className="grid gap-6 xl:grid-cols-2">
                <section aria-label="Write" className="min-w-0 space-y-4">
                  <label className="block">Title<input className="title field mt-1 text-2xl" lang={l} dir={dirOf(l)} maxLength={300} value={form[k.title]} onChange={(e) => editText(l, "title", e.target.value)} /></label>
                  <label className="block">Excerpt<textarea className="field mt-1" rows={3} lang={l} dir={dirOf(l)} maxLength={1000} value={form[k.excerpt]} onChange={(e) => editText(l, "excerpt", e.target.value)} /></label>
                  <RichText lang={l} label={`${NAME[l]} article text`} value={form[k.body]} onChange={(html) => editText(l, "body", html)} />
                </section>
                <Preview lang={l} title={form[k.title]} html={form[k.body]} cover={form.coverImageUrl} alt={form.coverAlt} />
              </div>
            </Tabs.Content>
          );
        })}
      </Tabs.Root>

      <section aria-labelledby="details" className="mt-10 border-t border-line pt-6">
        <h2 id="details" className="text-xl font-semibold">Details</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <label className="block">Original language
            <select className="field mt-1" value={from} onChange={(e) => { const l = e.target.value as Lang; edit({ originalLang: l }); setTab(l); }}><option value="ur">Urdu</option><option value="en">English</option></select>
          </label>
          <label className="block">Category
            <select className="field mt-1" value={form.categoryId ?? ""} onChange={(e) => edit({ categoryId: e.target.value || null })}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.nameEn} / {c.nameUr}</option>)}</select>
          </label>
          <label className="block">Web address<input className="field mt-1" value={form.slug} placeholder="from the English title" onChange={(e) => { setSlugTouched(true); edit({ slug: e.target.value }); }} onBlur={(e) => e.target.value !== slugify(e.target.value) && edit({ slug: slugify(e.target.value) })} /></label>
          <label className="block">Tags, separated by commas<input className="field mt-1" dir="auto" value={form.tags} onChange={(e) => edit({ tags: e.target.value })} /></label>
          <div>
            <label className="block">Publish time, in your time zone<input type="datetime-local" className="field mt-1" aria-describedby="publish-time-help" value={form.publishAt} onChange={(e) => edit({ publishAt: e.target.value })} /></label>
            <p id="publish-time-help" className="mt-1 text-sm text-muted">Goes live at the first automatic check after this time. On Vercel&rsquo;s free plan that is once a day, early in the morning.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <ImageDrop label={form.coverImageUrl ? "Drop or choose a different cover image" : "Drop a cover image here, or click to choose one"} onUploaded={(url) => edit({ coverImageUrl: url, coverAlt: "" })} />
          <div className="space-y-3">
            <label className="block">Cover image address<input className="field mt-1" value={form.coverImageUrl} onChange={(e) => edit({ coverImageUrl: e.target.value })} /></label>
            <label className="block">Cover description (alt text){form.coverImageUrl && ", required"}<input className="field mt-1" dir="auto" value={form.coverAlt} aria-required={Boolean(form.coverImageUrl)} onChange={(e) => edit({ coverAlt: e.target.value })} /></label>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Uses the public reader's own article component, so what you see is what readers get. */
function Preview({ lang, title, html, cover, alt }: { lang: Lang; title: string; html: string; cover: string; alt: string }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => void previewBlocks(html).then((b) => !stale && setBlocks(b)).catch(() => {}), 500);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [html]);
  return (
    <section aria-label="Preview" className="panel min-w-0 p-6" data-testid="preview">
      <h2 lang={lang} dir={dirOf(lang)} className="title mb-4 text-4xl font-bold">{title}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element -- may be an address that is still being typed */}
      {/^(\/|https:)/.test(cover) && <img src={cover} alt={alt} className="mb-6 aspect-[2/1] w-full object-cover" />}
      {blocks.length ? <ArticleBody blocks={blocks} lang={lang} /> : <p className="text-muted">The preview appears as you write.</p>}
    </section>
  );
}
