import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import type { ReactNode } from "react";
import { I18nProvider, type ClientMessages } from "@/components/reader/i18n";
import { SettingsEffects } from "@/components/reader/ReaderEffects";
import { SiteFooter, SiteHeader } from "@/components/reader/SiteChrome";
import { themeScript } from "@/components/reader/themeScript";
import { dirOf, getMessages, isLang, LANGS } from "@/lib/i18n";
import { adsenseClient, getSettings } from "@/lib/settings";
import { SITE_URL } from "@/lib/site";
import urduFont from "@/lib/urduFont.json";
import "../public.css";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };

export const revalidate = 3600;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b3a8c" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const s = await getSettings();
  const ur = lang !== "en";
  const name = ur ? s.siteNameUr : s.siteNameEn;
  const client = adsenseClient(s);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: name, template: `%s | ${name}` },
    description: ur ? s.taglineUr : s.taglineEn,
    openGraph: { siteName: name, locale: ur ? "ur_PK" : "en_GB", type: "website" },
    twitter: { card: "summary_large_image" },
    ...(client && { other: { "google-adsense-account": client } }),
  };
}

const JAMEEL = "/fonts/JameelNooriNastaleeq.woff2";

export default async function Layout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  // Page copy stays on the server; only interface strings reach the browser.
  const strings: ClientMessages & { pages?: unknown } = { ...getMessages(lang) };
  delete strings.pages;
  const s = await getSettings();
  const client = adsenseClient(s);
  const adsOn = process.env.NEXT_PUBLIC_ADS_ENABLED === "true" && client;
  const font = lang === "en" ? "/fonts/Literata.woff2" : urduFont.hasJameel ? JAMEEL : "/fonts/NotoNastaliqUrdu.woff2";
  return (
    <html lang={lang} dir={dirOf(lang)} suppressHydrationWarning>
      <head>
        <link rel="preload" href={font} as="font" type="font/woff2" crossOrigin="anonymous" />
        {urduFont.hasJameel && <style>{`@font-face{font-family:"Jameel Noori Nastaleeq";src:url("${JAMEEL}") format("woff2");font-display:swap}`}</style>}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex flex-col">
        <I18nProvider lang={lang} t={strings}>
          <SettingsEffects />
          <a href="#content" className="sr-only z-50 bg-accent text-on-accent focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:px-5 focus:py-3">{strings.nav.skip}</a>
          <SiteHeader name={lang === "ur" ? s.siteNameUr : s.siteNameEn} />
          {children}
          <SiteFooter lang={lang} settings={s} />
          <div id="live" aria-live="polite" className="sr-only" />
        </I18nProvider>
        {adsOn && (
          // The id must not be "adsbygoogle": browsers expose ids as globals, which would hide Google's queue.
          <Script id="adsense" strategy="afterInteractive" crossOrigin="anonymous" src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`} {...(s.slots["mobile-anchor"].on && { "data-overlays": "bottom" })} />
        )}
        {process.env.VERCEL && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
