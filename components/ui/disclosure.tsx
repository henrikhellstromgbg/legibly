import * as React from "react"
import { cn } from "@/lib/utils"
export type DisclosureProps = React.ComponentProps<"details"> & { unstyled?: boolean }
const Disclosure = React.forwardRef<HTMLDetailsElement, DisclosureProps>(
  ({ className, unstyled = false, ...props }, ref) => <details ref={ref} data-slot="disclosure" className={cn(!unstyled && "rounded-md border border-[var(--lg-line)] p-4", className)} {...props} />
)
Disclosure.displayName = "Disclosure"
const DisclosureSummary = React.forwardRef<HTMLElement, React.ComponentProps<"summary"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <summary ref={ref} data-slot="disclosure-summary" className={cn(!unstyled && "cursor-pointer font-bold", className)} {...props} />
)
DisclosureSummary.displayName = "DisclosureSummary"
export { Disclosure, DisclosureSummary }
