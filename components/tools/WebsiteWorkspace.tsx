'use client'
import{createContext,useState,type ReactNode}from'react'
import type{ScanReport}from'@/lib/scan-types'
export type SavedInspection={jobId:string;token:string;report:ScanReport}
type Workspace={saved:SavedInspection|null;remember:(value:SavedInspection|null)=>void}
export const WebsiteContext=createContext<Workspace|null>(null)
export function WebsiteWorkspaceProvider({children}:{children:ReactNode}){
 const[saved,remember]=useState<SavedInspection|null>(null)
 return<WebsiteContext.Provider value={{saved,remember}}>{children}</WebsiteContext.Provider>
}
