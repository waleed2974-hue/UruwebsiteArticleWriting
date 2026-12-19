"use client";
import * as S from "@radix-ui/react-switch";
import { useId } from "react";

export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <label id={`${id}l`} htmlFor={id} className="grow py-2">{label}</label>
      <S.Root id={id} aria-labelledby={`${id}l`} checked={checked} onCheckedChange={onChange} className="group flex h-11 w-14 shrink-0 items-center">
        <span className="flex h-7 w-14 items-center rounded-full border-2 border-ink bg-bg px-0.5 group-data-[state=checked]:bg-accent">
          <S.Thumb className="block size-5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-accent rtl:data-[state=checked]:-translate-x-6" />
        </span>
      </S.Root>
    </div>
  );
}
