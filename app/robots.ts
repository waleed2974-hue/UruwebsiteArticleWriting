import type { MetadataRoute } from "next";
import { abs } from "@/lib/site";

// The private host has its own robots.txt (see middleware.ts). It is not mentioned here.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/*/search"] }, sitemap: abs("/sitemap.xml") };
}
