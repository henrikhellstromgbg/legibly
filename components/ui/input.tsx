import * as React from "react";
import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  scale = "control",
  ...props
}: React.ComponentProps<"input"> & { scale?: "control" | "hero" }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-base file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        scale === "hero"
          ? "h-[var(--control-hero-height)] text-lg px-4"
          : "h-[var(--control-height)]",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
