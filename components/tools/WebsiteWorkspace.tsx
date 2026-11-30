'use client'
import { createContext, useState, type ReactNode } from 'react'
import type { ScanReport, ViewportName } from '@/lib/scan-types'
export type SavedInspection = { report: ScanReport; jobId?: string; token?: string }
export type ScannerDraft = { url: string; viewport: ViewportName }
type Workspace = {
  saved: SavedInspection | null
  remember: (value: SavedInspection | null) => void
  scannerDraft: ScannerDraft | null
  setScannerDraft: (value: ScannerDraft | null) => void
}
export const WebsiteContext = createContext<Workspace | null>(null)
export function WebsiteWorkspaceProvider({ children }: { children: ReactNode }) {
  const [saved, remember] = useState<SavedInspection | null>(null)
  const [scannerDraft, setScannerDraft] = useState<ScannerDraft | null>(null)
  return <WebsiteContext.Provider value={{ saved, remember, scannerDraft, setScannerDraft }}>{children}</WebsiteContext.Provider>
}
