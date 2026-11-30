import type { PageScan } from './scan-types.ts'
import type { Store } from './store.ts'

/** Production I/O is async; the local SQLite adapter remains synchronous. */
export type Repository = {
  [Key in keyof Store]: Store[Key] extends (...args: infer Args) => infer Result
    ? (...args: Args) => Result | Promise<Result>
    : Store[Key]
} & {
  saveJobPage?: (id: string, leaseToken: string, page: PageScan, now?: number) => Promise<{ complete: boolean; pages: PageScan[] }>
}

/** Shared entitlements; clients cannot choose or mutate their own plan. */
export const PLAN_LIMITS = {
  preview: { sites: 1, pages: 25, monthlyUnits: 350 },
  monitor: { sites: 1, pages: 25, monthlyUnits: 350 },
  agency: { sites: 5, pages: 100, monthlyUnits: 1400 },
  inactive: { sites: 0, pages: 0, monthlyUnits: 0 },
} as const
