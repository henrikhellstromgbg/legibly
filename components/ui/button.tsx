import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

// shadcn/ui Button, adapted to Legibly tokens and existing native-control layouts.
const buttonVariants = cva("", {
  variants: {
    variant: {
      default: "bg-[var(--lg-action)] text-[var(--lg-surface)] hover:bg-[var(--lg-action-hover)]",
      outline: "border border-[var(--lg-input-border)] bg-[var(--lg-surface)] text-[var(--lg-action)] hover:bg-[var(--lg-tint)]",
      secondary: "border border-[var(--lg-input-border)] bg-[var(--lg-surface)] text-[var(--lg-action)] hover:bg-[var(--lg-tint)]",
      ghost: "text-[var(--lg-action)] hover:bg-[var(--lg-tint)]",
      link: "text-[var(--lg-action)] underline-offset-4 hover:underline",
      destructive: "bg-[#b91c1c] text-white hover:bg-[#991b1b]",
      dark: "bg-black text-white hover:bg-neutral-800",
      unstyled: "",
    },
    size: {
      default: "min-h-11 px-6 py-2.5",
      sm: "min-h-10 px-3 py-1 text-sm",
      lg: "min-h-12 px-8 py-3 text-base",
      full: "min-h-12 w-full px-6 py-3 text-base",
      icon: "size-11 p-2",
      unstyled: "",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
})

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return <Comp ref={ref} data-slot="button" className={cn(variant !== "unstyled" && "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-base font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0", buttonVariants({ variant, size: variant === "unstyled" ? "unstyled" : size }), className)} {...props} />
  }
)
Button.displayName = "Button"
export { Button, buttonVariants }
