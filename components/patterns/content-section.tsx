"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import "./content-section.css";

/** Shared, always-visible information and settings. */
export function ContentSection({
  title,
  children,
  className,
  headingClassName,
  level = 3,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  headingClassName?: string;
  level?: 2 | 3;
}) {
  const headingId = useId();
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div
      aria-labelledby={headingId}
      {...props}
      className={cn("content-section outline-none", className)}
    >
      <Heading
        id={headingId}
        className={cn("content-section-heading", headingClassName)}
      >
        {title}
      </Heading>
      {children}
    </div>
  );
}
