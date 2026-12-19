import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import urduFont from "@/lib/urduFont.json";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Dashboard" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// A separate root layout, so nothing here is ever bundled with the public site.
export default function AdminRoot({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <head>{urduFont.hasJameel && <style>{`@font-face{font-family:"Jameel Noori Nastaleeq";src:url("/fonts/JameelNooriNastaleeq.woff2") format("woff2");font-display:swap}`}</style>}</head>
      <body>{children}</body>
    </html>
  );
}
