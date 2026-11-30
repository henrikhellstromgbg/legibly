import * as React from "react"
import { cn } from "@/lib/utils"

const Table = React.forwardRef<HTMLTableElement, React.ComponentProps<"table"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <table ref={ref} data-slot="table" className={cn(!unstyled && "w-full caption-bottom text-sm", className)} {...props} />
)
Table.displayName = "Table"
const TableHeader = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<"thead"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <thead ref={ref} data-slot="table-header" className={cn(!unstyled && "[&_tr]:border-b", className)} {...props} />
)
TableHeader.displayName = "TableHeader"
const TableBody = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<"tbody"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <tbody ref={ref} data-slot="table-body" className={cn(!unstyled && "[&_tr:last-child]:border-0", className)} {...props} />
)
TableBody.displayName = "TableBody"
const TableFooter = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<"tfoot"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <tfoot ref={ref} data-slot="table-footer" className={cn(!unstyled && "border-t bg-[var(--lg-tint)] font-bold", className)} {...props} />
)
TableFooter.displayName = "TableFooter"
const TableRow = React.forwardRef<HTMLTableRowElement, React.ComponentProps<"tr"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <tr ref={ref} data-slot="table-row" className={cn(!unstyled && "border-b border-[var(--lg-line)]", className)} {...props} />
)
TableRow.displayName = "TableRow"
const TableHead = React.forwardRef<HTMLTableCellElement, React.ComponentProps<"th"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <th ref={ref} data-slot="table-head" className={cn(!unstyled && "h-11 px-3 text-left align-middle font-bold", className)} {...props} />
)
TableHead.displayName = "TableHead"
const TableCell = React.forwardRef<HTMLTableCellElement, React.ComponentProps<"td"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <td ref={ref} data-slot="table-cell" className={cn(!unstyled && "p-3 align-middle", className)} {...props} />
)
TableCell.displayName = "TableCell"
const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.ComponentProps<"caption"> & { unstyled?: boolean }>(
  ({ className, unstyled = false, ...props }, ref) => <caption ref={ref} data-slot="table-caption" className={cn(!unstyled && "mt-4 text-sm text-[var(--lg-text-muted)]", className)} {...props} />
)
TableCaption.displayName = "TableCaption"
export { Table, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell, TableCaption }
