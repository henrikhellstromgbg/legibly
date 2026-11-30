import * as React from "react"
import { cn } from "@/lib/utils"
export type NativeSelectProps = React.ComponentProps<"select"> & { unstyled?: boolean }
// Keep the platform select and native event API; no wrapper changes field geometry.
const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, unstyled = false, ...props }, ref) => <select ref={ref} data-slot="native-select" className={cn(!unstyled && "min-h-11 w-full max-w-80 rounded-md border border-[var(--lg-input-border)] bg-[var(--lg-surface)] px-3 py-2 text-base text-[var(--lg-ink)] disabled:cursor-not-allowed disabled:opacity-50", className)} {...props} />
)
NativeSelect.displayName = "NativeSelect"
function NativeSelectOption(props: React.ComponentProps<"option">) { return <option data-slot="native-select-option" {...props} /> }
function NativeSelectOptGroup(props: React.ComponentProps<"optgroup">) { return <optgroup data-slot="native-select-optgroup" {...props} /> }
export { NativeSelect, NativeSelectOption, NativeSelectOptGroup }
