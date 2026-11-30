"use client";

import type { ComponentProps, ReactNode, Ref } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import "./scan-disclosure.css";

type Props = Omit<ComponentProps<typeof Collapsible>, "children" | "title"> & {
  title: ReactNode;
  children: ReactNode;
  heading?: boolean;
  ref?: Ref<HTMLDivElement>;
};

export function ScanDisclosure({
  title,
  children,
  heading = false,
  ...props
}: Props) {
  const trigger = (
    <CollapsibleTrigger asChild>
      <Button type="button" variant="ghost" className="scan-disclosure-trigger">
        <span>{title}</span>
        <ChevronDown aria-hidden="true" />
      </Button>
    </CollapsibleTrigger>
  );
  return (
    <Collapsible {...props}>
      {heading ? <h2>{trigger}</h2> : trigger}
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
