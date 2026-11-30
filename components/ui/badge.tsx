import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
const badgeVariants = cva("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold", {
  variants: { variant: {
    default: "border-transparent bg-[var(--lg-action)] text-white",
    secondary: "border-transparent bg-[var(--lg-tint)] text-[var(--lg-ink)]",
    destructive: "border-transparent bg-red-700 text-white",
    outline: "border-[var(--lg-line)] text-[var(--lg-ink)]",
    accent: "border-[var(--lg-line)] bg-[var(--lg-tint)] text-[var(--lg-action)]",
    dark: "border-transparent bg-black text-white",
    muted: "border-transparent bg-[var(--lg-tint)] text-[var(--lg-text-muted)]",
    unstyled: "",
  } }, defaultVariants: { variant: "default" },
})
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> { unstyled?: boolean }
function Badge({ className, variant, unstyled = false, ...props }: BadgeProps) { return <div data-slot="badge" className={cn(!unstyled && variant !== "unstyled" && badgeVariants({ variant }), className)} {...props} /> }
export { Badge, badgeVariants }
