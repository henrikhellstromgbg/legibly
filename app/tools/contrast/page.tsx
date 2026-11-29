'use client'
import { useState } from 'react'
import Link from 'next/link'
import { contrastRatio } from '@/lib/contrast'
export default function Contrast() {
 const [foreground,setForeground]=useState('#333333'),[background,setBackground]=useState('#ffffff')
 const valid=/^#[\da-f]{6}$/i.test(foreground)&&/^#[\da-f]{6}$/i.test(background)
 const ratio=valid?contrastRatio(foreground,background):null
 return <main className="legibly-shell"><header className="legibly-header"><Link href="/" className="legibly-brand">Legibly</Link></header><div className="legibly-content legibly-stack"><h1>Kontrastkontroll / Contrast checker</h1><p>WCAG 2.2 AA · sRGB · Ogenomskinliga färger / Opaque colours</p><label>Textfärg / Text colour<input className="input" value={foreground} onChange={e=>setForeground(e.target.value)} spellCheck={false}/></label><label>Bakgrund / Background<input className="input" value={background} onChange={e=>setBackground(e.target.value)} spellCheck={false}/></label><div aria-live="polite">{ratio===null?<p>Ange färg som #123456 / Enter a colour such as #123456.</p>:<><p style={{background,color:foreground,padding:24,border:'1px solid #888'}}>Exempeltext / Example text</p><p style={{fontSize:32,marginTop:20,fontVariantNumeric:'tabular-nums'}}>{ratio.toFixed(2)}:1</p><p>{ratio>=4.5?'✓':'×'} Vanlig text / Normal text · 4.5:1</p><p>{ratio>=3?'✓':'×'} Stor text / Large text · 3:1</p></>}</div><p>Stor text: minst 18 pt eller 14 pt fetstil. Large text: at least 18pt or 14pt bold. Resultatet gäller endast detta färgpar, inte hela sidans tillgänglighet. This result applies to this colour pair, not the accessibility of a page. Gradients, transparency, images and interaction states require separate review.</p><a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">WCAG: Contrast (Minimum)</a><Link href="/guides">Guider / Guides</Link></div></main>
}
