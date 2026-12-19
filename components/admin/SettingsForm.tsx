"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SwitchRow } from "@/components/ui/switch";
import { saveSettings } from "@/lib/admin/actions";
import type { AdSlotName, SiteSettings } from "@/lib/settingsSchema";
import { useRun } from "./useRun";

const SLOTS: [AdSlotName, string, string][] = [
  ["left-rail", "Side rail", "160 × 600, computers only"],
  ["right-rail", "Beside recent posts", "300 × 250"],
  ["in-article", "Inside the article", "after the third paragraph"],
  ["below-article", "Below the article", "responsive"],
  ["mobile-anchor", "Phone anchor", "bottom of the screen; also turn on Anchor ads in AdSense. No slot ID needed"],
];

export function SettingsForm({ initial, adsEnabled, envClient }: { initial: SiteSettings; adsEnabled: boolean; envClient: string }) {
  const [s, set] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useRun();
  const patch = (p: Partial<SiteSettings>) => {
    setSaved(false);
    set({ ...s, ...p });
  };
  const field = (key: "siteNameUr" | "siteNameEn" | "taglineUr" | "taglineEn" | "contactEmail" | "adsenseClient", label: string, extra: object = {}) => (
    <label className="block">{label}<input className="field mt-1" value={s[key]} onChange={(e) => patch({ [key]: e.target.value })} {...extra} /></label>
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => saveSettings(s), () => setSaved(true));
  };
  return (
    <form onSubmit={submit} className="mt-10 max-w-3xl space-y-10 border-t border-line pt-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-xl font-semibold">Site</legend>
        {field("siteNameUr", "Site name in Urdu", { lang: "ur", dir: "rtl", required: true })}
        {field("siteNameEn", "Site name in English", { required: true })}
        {field("taglineUr", "Tagline in Urdu", { lang: "ur", dir: "rtl" })}
        {field("taglineEn", "Tagline in English")}
        {field("contactEmail", "Contact email (shown on the Contact page)", { type: "email" })}
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-xl font-semibold">Social links</legend>
        {(["facebook", "x", "instagram", "youtube"] as const).map((k) => (
          <label key={k} className="block capitalize">{k}<input type="url" className="field mt-1" value={s.social[k]} placeholder="https://" onChange={(e) => patch({ social: { ...s.social, [k]: e.target.value } })} /></label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-xl font-semibold">Comments</legend>
        <SwitchRow label="Approve comments automatically from names already approved. Anyone can type a name, so this is safest left off." checked={s.autoApproveKnownNames} onChange={(v) => patch({ autoApproveKnownNames: v })} />
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-xl font-semibold">Google AdSense</legend>
        {!adsEnabled && <p className="mb-3 border-s-4 border-nuqta ps-3">Ads are switched off for the whole site. Set NEXT_PUBLIC_ADS_ENABLED to true and redeploy when AdSense has approved you.</p>}
        {field("adsenseClient", "Client ID", { placeholder: envClient || "ca-pub-1234567890" })}
        <div className="mt-4 divide-y divide-line">
          {SLOTS.map(([k, name, note]) => (
            <div key={k} className="grid items-center gap-x-6 py-2 sm:grid-cols-2">
              <div><SwitchRow label={name} checked={s.slots[k].on} onChange={(on) => patch({ slots: { ...s.slots, [k]: { ...s.slots[k], on } } })} /><p className="text-sm text-muted">{note}</p></div>
              {k !== "mobile-anchor" && <label className="text-sm">Slot ID<input inputMode="numeric" className="field mt-1" value={s.slots[k].id} onChange={(e) => patch({ slots: { ...s.slots, [k]: { ...s.slots[k], id: e.target.value } } })} /></label>}
            </div>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit" variant="solid" disabled={busy}>{busy ? "Saving" : "Save settings"}</Button>
        <p role="status" className={error ? "text-danger" : ""}>{error || (saved ? "Settings saved" : "")}</p>
      </div>
    </form>
  );
}
