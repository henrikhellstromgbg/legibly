'use client'
import { createContext, useCallback, useContext, useState } from 'react'
import type { ReactNode } from 'react'
export type TextHandoff = { slug: string; text: string; language: string; other?: string }
type TextWorkspace = { text: string; retain: boolean; language: string | null; setLanguage: (value: string | null) => void; setText: (text: string) => void; setRetain: (value: boolean) => void; clear: () => void; handoff: TextHandoff | null; sendTo: (value: TextHandoff) => void; clearHandoff: (value: TextHandoff) => void }
const Context = createContext<TextWorkspace | null>(null)
/** Memory only. No persistence, API submission or private content in navigation URLs. */
export function TextWorkspaceProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState(''), [retain, setRetain] = useState(false), [language, setLanguage] = useState<string | null>(null)
  const [handoff, setHandoff] = useState<TextHandoff | null>(null)
  const sendTo = useCallback((value: TextHandoff) => { setHandoff(value); if (retain) { setText(value.text); setLanguage(value.language) } }, [retain])
  const clearHandoff = useCallback((value: TextHandoff) => setHandoff(current => current === value ? null : current), [])
  return <Context.Provider value={{ text, retain, language, setLanguage, setText, setRetain, handoff, sendTo, clearHandoff, clear: () => { setText(''); setRetain(false); setLanguage(null); setHandoff(null) } }}>{children}</Context.Provider>
}
export function useTextWorkspace() { return useContext(Context) }
export default TextWorkspaceProvider
