"use client";
import { useId } from "react";

export function Segmented<T extends string>({ label, value, options, onChange, columns }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; columns?: number }) {
  const name = useId();
  return (
    <fieldset className="py-2">
      <legend className="pb-1 text-sm text-muted">{label}</legend>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label key={o.value} className="relative flex min-h-11 cursor-pointer items-center justify-center rounded border border-line px-1.5 text-center text-sm leading-tight has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent rtl:leading-loose">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="absolute inset-0 cursor-pointer opacity-0" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
