import * as React from "react"
import { cn } from "@/lib/utils"
export type LabelProps = React.ComponentProps<"label"> & { unstyled?: boolean }
const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, unstyled = false, ...props }, ref) => <label ref={ref} data-slot="label" className={cn(!unstyled && "text-base font-bold leading-6", className)} {...props} />
)
Label.displayName = "Label"
export { Label }
