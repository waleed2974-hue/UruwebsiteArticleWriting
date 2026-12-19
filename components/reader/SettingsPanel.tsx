"use client";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { AArrowDown, AArrowUp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { SwitchRow } from "@/components/ui/switch";
import { dirOf, fill } from "@/lib/lang";
import { useI18n } from "./i18n";
import { announce, DEFAULTS, defaultSize, MAX_SIZE, MIN_SIZE, updateSettings, useReaderSettings, type ReaderSettings } from "./settings-store";

function useMedia(q: string) {
  const [m, set] = useState(false);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => set(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export function SettingsPanel({ className }: { className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wide = useMedia("(min-width: 48rem)");
  const trigger = (
    <Button className={className} aria-label={t.settings.title}>
      <span aria-hidden lang="en" className="font-read text-xl">Aa</span>
    </Button>
  );
  if (wide)
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={8} collisionPadding={12} aria-label={t.settings.title} className="z-50 max-h-[min(40rem,var(--radix-popover-content-available-height))] w-96 overflow-y-auto rounded border-2 border-ink bg-bg p-5 text-ink">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t.settings.title}</h2>
              <Popover.Close asChild><Button aria-label={t.settings.close}><X aria-hidden /></Button></Popover.Close>
            </div>
            <Controls />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto border-t-2 border-ink bg-bg p-5 text-ink">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">{t.settings.title}</Dialog.Title>
            <Dialog.Close asChild><Button aria-label={t.settings.close}><X aria-hidden /></Button></Dialog.Close>
          </div>
          <Controls />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Controls() {
  const { t, lang } = useI18n();
  const s = useReaderSettings();
  const m = t.settings;
  const size = s.size ?? defaultSize(lang);
  const say = (name: string, value: string) => announce(fill(m.changed, { name, value }));

  const pick = <K extends "font" | "line" | "spacing" | "width" | "theme" | "align">(key: K, label: string, options: { value: ReaderSettings[K]; label: string }[], columns?: number) => (
    <Segmented
      label={label}
      value={s[key]}
      options={options}
      columns={columns}
      onChange={(v) => {
        updateSettings({ [key]: v });
        say(label, options.find((o) => o.value === v)?.label ?? "");
      }}
    />
  );
  const toggle = (key: "ruler" | "focus" | "underline" | "cursor" | "motion", label: string, checked = Boolean(s[key])) => (
    <SwitchRow
      label={label}
      checked={checked}
      onChange={(v) => {
        updateSettings({ [key]: v });
        say(label, v ? m.on : m.off);
      }}
    />
  );
  const setSize = (v: number) => {
    updateSettings({ size: v });
    say(m.size, `${v}px`);
  };
  return (
    <div>
      <p className="pt-2 text-sm text-muted">{m.size} <span dir="ltr">{size}px</span></p>
      <div className="flex items-center gap-2">
        <Button variant="outline" aria-label={m.smaller} disabled={size <= MIN_SIZE} onClick={() => setSize(size - 1)}><AArrowDown aria-hidden /></Button>
        <Slider label={m.size} value={size} min={MIN_SIZE} max={MAX_SIZE} dir={dirOf(lang)} text={`${size}px`} onChange={setSize} />
        <Button variant="outline" aria-label={m.larger} disabled={size >= MAX_SIZE} onClick={() => setSize(size + 1)}><AArrowUp aria-hidden /></Button>
      </div>
      {pick("theme", m.theme, [{ value: "light", label: m.light }, { value: "sepia", label: m.sepia }, { value: "dark", label: m.dark }, { value: "hc-yellow", label: m.hcYellow }, { value: "hc-white", label: m.hcWhite }], 3)}
      {pick("font", m.font, [{ value: "default", label: m.fontDefault }, { value: "system", label: m.fontSystem }, { value: "atkinson", label: m.fontAtkinson }, { value: "dyslexic", label: m.fontDyslexic }], 2)}
      {m.fontNote && <p className="text-sm text-muted">{m.fontNote}</p>}
      {pick("line", m.line, [{ value: "compact", label: m.compact }, { value: "normal", label: m.normal }, { value: "relaxed", label: m.relaxed }, { value: "extra", label: m.extra }])}
      {pick("spacing", m.spacing, [{ value: "normal", label: m.normal }, { value: "wide", label: m.wide }, { value: "wider", label: m.wider }])}
      {pick("width", m.width, [{ value: "narrow", label: m.narrow }, { value: "medium", label: m.medium }, { value: "wide", label: m.wide }])}
      {pick("align", m.align, [{ value: "start", label: m.start }, { value: "justify", label: m.justify }])}
      <div className="mt-2 border-t border-line pt-2">
        {toggle("ruler", m.ruler)}
        {toggle("focus", m.focus)}
        {toggle("motion", m.motion, s.motion ?? (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches))}
        {toggle("underline", m.underline)}
        {toggle("cursor", m.cursor)}
      </div>
      <Button variant="outline" className="mt-3 w-full" onClick={() => { updateSettings(DEFAULTS); announce(m.resetDone); }}>{m.reset}</Button>
    </div>
  );
}
