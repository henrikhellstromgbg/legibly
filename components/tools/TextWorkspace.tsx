'use client'
import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
type TextWorkspace = { text: string; retain: boolean; setText: (text: string) => void; setRetain: (value: boolean) => void; clear: () => void }
const Context = createContext<TextWorkspace | null>(null)
/** Memory only. No persistence, API submission or private content in navigation URLs. */
export function TextWorkspaceProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState(''), [retain, setRetain] = useState(false)
  return <Context.Provider value={{ text, retain, setText, setRetain, clear: () => { setText(''); setRetain(false) } }}>{children}</Context.Provider>
}
export function useTextWorkspace() { return useContext(Context) }
export default TextWorkspaceProvider
