'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import Link from 'next/link'
import { contrastRatio } from '@/lib/contrast'
export default function ContrastTool({lang}:{lang:'sv'|'en'}) {
 const sv=lang==='sv'
 const [foreground,setForeground]=useState('#333333'),[background,setBackground]=useState('#ffffff')
 const valid=/^#[\da-f]{6}$/i.test(foreground)&&/^#[\da-f]{6}$/i.test(background)
 const ratio=valid?contrastRatio(foreground,background):null
 return <main className="legibly-shell" lang={lang}><div className="legibly-content legibly-stack"><h1>{sv?'Kontrollera textkontrast':'Check text contrast'}</h1><p>WCAG 2.2 AA · sRGB · {sv?'Ogenomskinliga färger':'Opaque colours'}</p><Label unstyled>{sv?'Textfärg':'Text colour'}<Input unstyled className="input" value={foreground} onChange={e=>setForeground(e.target.value)} spellCheck={false}/></Label><Label unstyled>{sv?'Bakgrund':'Background'}<Input unstyled className="input" value={background} onChange={e=>setBackground(e.target.value)} spellCheck={false}/></Label><div aria-live="polite">{ratio===null?<p>{sv?'Ange en färg som #123456.':'Enter a colour such as #123456.'}</p>:<><p style={{background,color:foreground,padding:24,border:'1px solid #888'}}>{sv?'Exempeltext':'Example text'}</p><p style={{fontSize:32,marginTop:20,fontVariantNumeric:'tabular-nums'}}>{ratio.toFixed(2)}:1</p><p>{ratio>=4.5?'✓':'×'} {sv?'Vanlig text':'Normal text'} · 4.5:1</p><p>{ratio>=3?'✓':'×'} {sv?'Stor text':'Large text'} · 3:1</p></>}</div><p>{sv?'Stor text är minst 18 pt eller 14 pt i fetstil. Resultatet gäller endast detta färgpar, inte hela sidans tillgänglighet. Toningar, genomskinlighet, bilder och interaktionstillstånd behöver bedömas separat.':'Large text is at least 18pt or 14pt bold. This result applies to this colour pair, not the accessibility of a page. Gradients, transparency, images and interaction states need separate review.'}</p><a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">WCAG: Contrast (Minimum)</a><Link href="/guides">{sv?'Guider':'Guides'}</Link></div></main>
}
