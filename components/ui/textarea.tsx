import * as React from "react"
import { cn } from "@/lib/utils"
export type TextareaProps = React.ComponentProps<"textarea"> & { unstyled?: boolean }
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, unstyled = false, ...props }, ref) => <textarea ref={ref} data-slot="textarea" className={cn(!unstyled && "flex min-h-32 w-full min-w-0 rounded-md border border-[var(--lg-input-border)] bg-[var(--lg-surface)] px-3 py-2 text-base text-[var(--lg-ink)] placeholder:text-[var(--lg-text-subtle)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-700", className)} {...props} />
)
Textarea.displayName = "Textarea"
export { Textarea }
