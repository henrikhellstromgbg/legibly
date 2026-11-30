import * as React from "react"
import { cn } from "@/lib/utils"
export type SeparatorProps = React.ComponentProps<"div"> & { orientation?: "horizontal" | "vertical"; decorative?: boolean; unstyled?: boolean }
const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  ({ className, orientation = "horizontal", decorative = true, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="separator" data-orientation={orientation} role={decorative ? "none" : "separator"} aria-orientation={decorative ? undefined : orientation} className={cn(!unstyled && "shrink-0 bg-[var(--lg-line)]", !unstyled && (orientation === "horizontal" ? "h-px w-full" : "h-full w-px"), className)} {...props} />
)
Separator.displayName = "Separator"
export { Separator }
