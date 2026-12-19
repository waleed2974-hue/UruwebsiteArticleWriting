import { z } from "zod";

export const AD_SLOTS = ["left-rail", "right-rail", "in-article", "below-article", "mobile-anchor"] as const;
export type AdSlotName = (typeof AD_SLOTS)[number];
export type Slots = Record<AdSlotName, { id: string; on: boolean }>;

const str = (max = 200) => z.string().trim().max(max);
const url = z.union([z.literal(""), z.url({ protocol: /^https?$/ })]);
const slot = z.object({ id: z.string().trim().regex(/^\d*$/, "Slot IDs contain digits only"), on: z.boolean() });

export const settingsSchema = z.object({
  siteNameUr: str(80).min(1).default("روزانہ مضامین"),
  siteNameEn: str(80).min(1).default("Rozana Reader"),
  taglineUr: str().default("ہر روز ایک نئی تحریر، اردو اور انگریزی میں"),
  taglineEn: str().default("Something new to read each day, in Urdu and English"),
  contactEmail: z.union([z.literal(""), z.email()]).default(""),
  adsenseClient: z.string().trim().regex(/^(ca-pub-\d+)?$/, "Use the form ca-pub-1234567890").default(""),
  slots: z.record(z.enum(AD_SLOTS), slot).default(Object.fromEntries(AD_SLOTS.map((s) => [s, { id: "", on: true }])) as Slots),
  social: z.object({ facebook: url, x: url, instagram: url, youtube: url }).default({ facebook: "", x: "", instagram: "", youtube: "" }),
  autoApproveKnownNames: z.boolean().default(false),
});
export type SiteSettings = z.infer<typeof settingsSchema>;
