import * as React from "react"
import { cn } from "@/lib/utils"

type CardProps = React.ComponentProps<"div"> & { unstyled?: boolean }
const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card" className={cn(!unstyled && "rounded-xl border border-[var(--lg-line)] bg-[var(--lg-surface)] text-[var(--lg-ink)]", className)} {...props} />)
Card.displayName = "Card"
const CardHeader = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card-header" className={cn(!unstyled && "flex flex-col gap-1.5 p-6", className)} {...props} />)
CardHeader.displayName = "CardHeader"
const CardTitle = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card-title" className={cn(!unstyled && "font-bold leading-6", className)} {...props} />)
CardTitle.displayName = "CardTitle"
const CardDescription = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card-description" className={cn(!unstyled && "text-sm text-[var(--lg-text-muted)]", className)} {...props} />)
CardDescription.displayName = "CardDescription"
const CardContent = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card-content" className={cn(!unstyled && "p-6 pt-0", className)} {...props} />)
CardContent.displayName = "CardContent"
const CardFooter = React.forwardRef<HTMLDivElement, CardProps>(({ className, unstyled = false, ...props }, ref) => <div ref={ref} data-slot="card-footer" className={cn(!unstyled && "flex items-center gap-2 p-6 pt-0", className)} {...props} />)
CardFooter.displayName = "CardFooter"
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter }
