import * as React from "react"
import { cn } from "@/lib/utils"

export type InputProps = React.ComponentProps<"input"> & { unstyled?: boolean }
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, unstyled = false, ...props }, ref) => <input ref={ref} data-slot="input" type={type} className={cn(!unstyled && !["checkbox", "radio", "range", "color", "file", "hidden"].includes(type || "") && "flex min-h-11 w-full min-w-0 rounded-md border border-[var(--lg-input-border)] bg-[var(--lg-surface)] px-3 py-2 text-base text-[var(--lg-ink)] placeholder:text-[var(--lg-text-subtle)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-700", className)} {...props} />
)
Input.displayName = "Input"
export { Input }
