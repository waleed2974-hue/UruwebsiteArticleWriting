"use client";
import * as S from "@radix-ui/react-slider";

export function Slider({ label, value, min, max, step = 1, dir, text, onChange }: { label: string; value: number; min: number; max: number; step?: number; dir?: "ltr" | "rtl"; text?: string; onChange: (v: number) => void }) {
  return (
    <S.Root dir={dir} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => v !== undefined && onChange(v)} className="relative flex h-11 grow touch-none items-center">
      <S.Track className="relative h-1.5 grow rounded-full bg-line">
        <S.Range className="absolute h-full rounded-full bg-accent" />
      </S.Track>
      <S.Thumb aria-label={label} aria-valuetext={text} className="flex size-11 items-center justify-center rounded-full">
        <span className="size-6 rounded-full border-2 border-bg bg-accent ring-2 ring-accent" />
      </S.Thumb>
    </S.Root>
  );
}
