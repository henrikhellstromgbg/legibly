'use client'
import { Button } from '@/components/ui/button'
import {Suspense,useState} from 'react'
import {useSearchParams} from 'next/navigation'
import Link from 'next/link'
function Verify(){
 const params=useSearchParams(),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 async function verify(){setBusy(true);try{const response=await fetch('/api/account/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:params.get('token')})});const result=await response.json();setMessage(response.ok?'E-postadressen är verifierad. Du kan nu välja sammanfattningar i arbetsytan.':result.error)}catch{setMessage('Kunde inte verifiera. Försök igen.')}finally{setBusy(false)}}
 return <main className="legibly-content legibly-stack"><h1>Verifiera e-post / Verify email</h1><p>Bekräfta adressen för ditt Legibly-konto. Detta aktiverar inte e-postsammanfattningar automatiskt. Confirm your address; summaries remain opt-in.</p><Button variant="unstyled" className="legibly-button" disabled={busy} onClick={verify}>Bekräfta / Confirm</Button><p role="status">{message}</p><Link href="/dashboard">Till arbetsytan / Open workspace</Link></main>
}
export default function Page(){return <Suspense fallback={<p>Laddar / Loading…</p>}><Verify/></Suspense>}
