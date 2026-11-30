"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Progress as ProgressPrimitive } from "radix-ui"

const DEFAULT_PROGRESS_MAX = 100

/** shadcn Progress with finite, bounded values and support for count-based maxima. */
function Progress({
  className,
  value,
  max = DEFAULT_PROGRESS_MAX,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const limit = Number.isFinite(max) && max > 0 ? max : DEFAULT_PROGRESS_MAX
  const current = typeof value === "number" && Number.isFinite(value)
    ? Math.min(limit, Math.max(0, value))
    : null
  const percentage = current === null ? 0 : current / limit * DEFAULT_PROGRESS_MAX

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={current}
      max={limit}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-primary/20",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="h-full w-full flex-1 bg-primary transition-transform"
        style={{ transform: `translateX(-${DEFAULT_PROGRESS_MAX - percentage}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
