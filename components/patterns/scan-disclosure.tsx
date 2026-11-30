"use client";
import type { ComponentProps, ReactNode } from "react";
import { ContentSection } from "./content-section";
import "./scan-disclosure.css";
type Props = Omit<ComponentProps<"div">, "children" | "title"> & {
  title: ReactNode;
  children: ReactNode;
  heading?: boolean;
};
export function ScanDisclosure({
  title,
  children,
  heading = false,
  ...props
}: Props) {
  return (
    <ContentSection title={title} level={heading ? 2 : 3} {...props}>
      <div className="scan-section-content">{children}</div>
    </ContentSection>
  );
}
