import * as React from "react"
import { cn } from "@/lib/utils"
export type CheckboxProps = Omit<React.ComponentProps<"input">, "type"> & { unstyled?: boolean; type?: "checkbox" }
// Native checkbox adapter retains checked/onChange(event), validation and form semantics.
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, unstyled = false, ...props }, ref) => <input ref={ref} data-slot="checkbox" type="checkbox" className={cn(!unstyled && "size-4 shrink-0 accent-[var(--lg-action)] disabled:cursor-not-allowed disabled:opacity-50", className)} {...props} />
)
Checkbox.displayName = "Checkbox"
export { Checkbox }
