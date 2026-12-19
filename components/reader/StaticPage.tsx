import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dirOf, fill, getMessages, isLang } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

type Params = { params: Promise<{ lang: string }> };
type Name = "about" | "contact" | "privacy" | "terms";

export function staticPage(name: Name) {
  async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { lang } = await params;
    if (!isLang(lang)) return {};
    return { title: getMessages(lang).pages[name].title, alternates: { canonical: `/${lang}/${name}`, languages: { "ur-PK": `/ur/${name}`, en: `/en/${name}` } } };
  }
  async function Page({ params }: Params) {
    const { lang } = await params;
    if (!isLang(lang)) notFound();
    const [t, s] = [getMessages(lang), await getSettings()];
    const site = lang === "ur" ? s.siteNameUr : s.siteNameEn;
    const contact = t.pages.contact;
    return (
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[96rem] px-4 pb-20 pt-6 md:px-6">
        <h1 className="text-4xl font-semibold rtl:leading-[2]">{t.pages[name].title}</h1>
        <div className="prose mt-6 !mx-0 !px-0" lang={lang} dir={dirOf(lang)}>
          {t.pages[name].body.map((p, i) => <p key={i}>{fill(p, { site })}</p>)}
          {name === "contact" && (s.contactEmail ? <p>{contact.email} <a href={`mailto:${s.contactEmail}`} dir="ltr">{s.contactEmail}</a></p> : <p>{contact.noEmail}</p>)}
        </div>
      </main>
    );
  }
  return { generateMetadata, Page };
}
