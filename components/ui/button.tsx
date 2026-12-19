import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const button = cva("inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed [&_svg]:size-5 [&_svg]:shrink-0", {
  variants: {
    variant: {
      solid: "bg-accent text-on-accent px-5 hover:opacity-90",
      outline: "border border-line px-4 hover:border-accent",
      ghost: "px-3 hover:bg-surface",
      danger: "border border-danger text-danger px-4 hover:bg-surface",
    },
  },
  defaultVariants: { variant: "ghost" },
});

export function Button({ className, variant, asChild, type, ...props }: ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean }) {
  const C = asChild ? Slot : "button";
  return <C type={asChild ? undefined : (type ?? "button")} className={cn(button({ variant }), className)} {...props} />;
}
