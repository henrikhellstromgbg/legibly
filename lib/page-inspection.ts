import type { Page } from 'puppeteer-core'

export const INSPECTION_LIMITS = { headings: 100, images: 200, controls: 300, text: 100000, snippet: 1200, attribute: 2048 }
export type InspectionLimits = typeof INSPECTION_LIMITS
export type NamedElement = { selector: string; html: string; name: string | null; nameSource: 'browser' | 'attributes/text estimate' | 'not exposed'; description: string; hidden: boolean }
export type PageInspection = {
  version: 1
  headings: { level: number; text: string; selector: string; html: string }[]
  images: { selector: string; html: string; tag: string; name: string; src: string; alt: string | null; linked: boolean; role: string; context: string }[]
  links: (NamedElement & { href: string; text: string; axIndex: number })[]
  forms: (NamedElement & { tag: string; type: string; labels: string[]; required: boolean; ariaRequired: string | null; ariaInvalid: string | null; axIndex: number })[]
  metadata: { title: string; description: string[]; language: string; canonical: string[]; viewport: string[]; robots: string[] }
  mainText: string
  textSource: 'main' | 'article' | 'body'
  totals: { headings: number; images: number; links: number; forms: number }
  truncated: string[]
  limitations: string[]
}
export type InspectionWarning = { kind: 'heuristic'; selector?: string; message: string }

/** These are structural review prompts, not extra WCAG failures. */
export function headingWarnings(headings: PageInspection['headings']): InspectionWarning[] {
  const warnings: InspectionWarning[] = []
  if (!headings.length) return [{ kind: 'heuristic', message: 'No exposed headings were captured. Review how the page communicates its structure.' }]
  if (!headings.some(heading => heading.level === 1)) warnings.push({ kind: 'heuristic', message: 'No level-one heading was captured. Review whether the page purpose and hierarchy are clear.' })
  let previous = 0
  for (const heading of headings) {
    if (!Number.isInteger(heading.level) || heading.level < 1) { warnings.push({ kind: 'heuristic', selector: heading.selector, message: 'This heading has an invalid or missing level. Inspect its role and aria-level.' }); continue }
    if (!heading.text.trim()) warnings.push({ kind: 'heuristic', selector: heading.selector, message: 'This heading has no captured text. Inspect its accessible name and purpose.' })
    if (previous && heading.level > previous + 1) warnings.push({ kind: 'heuristic', selector: heading.selector, message: `Heading level jumps from ${previous} to ${heading.level}. Review the hierarchy in context.` })
    previous = heading.level
  }
  return warnings
}
export function ambiguousLink(name: string | null): boolean {
  return !!name && /^(?:click here|here|read more|more|learn more|klicka här|här|läs mer|mer|visa mer)[.!…\s]*$/iu.test(name.trim())
}

/** Runs in the already-loaded document. It does not click, submit, fetch or render any new content. */
export function inspectDocument(limits: InspectionLimits): PageInspection {
  const bounded = (value: string | null | undefined, max = limits.attribute) => (value || '').replace(/\s+/gu, ' ').trim().slice(0, max)
  const hidden = (element: Element) => {
    const closed = element.closest('details:not([open])')
    if (closed && !closed.querySelector(':scope > summary')?.contains(element)) return true
    return !!element.closest('[hidden],[aria-hidden="true"]') || getComputedStyle(element).display === 'none' || getComputedStyle(element).visibility === 'hidden' || element.getClientRects().length === 0
  }
  const selector = (element: Element) => {
    if (element.id) {
      const id = `#${CSS.escape(element.id)}`
      if (document.querySelectorAll(id).length === 1) return id.slice(0, 400)
    }
    const path: string[] = []
    let current: Element | null = element
    for (let depth = 0; current && depth < 8; depth++) {
      const tag = current.tagName.toLowerCase()
      const siblings: Element[] = current.parentElement ? [...current.parentElement.children].filter(child => child.tagName === current!.tagName) : []
      path.unshift(`${tag}${siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(current) + 1})` : ''}`)
      if (tag === 'body') break
      current = current.parentElement
    }
    return path.join(' > ').slice(0, 400)
  }
  const byIds = (value: string | null) => bounded((value || '').split(/\s+/u).filter(Boolean).map(id => document.getElementById(id)?.textContent || '').join(' '))
  const estimateName = (element: Element) => {
    const labelledBy = element.getAttribute('aria-labelledby')
    if (labelledBy) return byIds(labelledBy)
    if (element.hasAttribute('aria-label')) return bounded(element.getAttribute('aria-label'))
    if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || element instanceof HTMLButtonElement) {
      const label = [...(element.labels || [])].map(item => item.textContent || '').join(' ')
      if (label.trim()) return bounded(label)
    }
    if (element instanceof HTMLInputElement && ['submit', 'reset', 'button'].includes(element.type)) return bounded(element.getAttribute('value'))
    if (element instanceof HTMLInputElement && element.type === 'image') return bounded(element.getAttribute('alt'))
    if (element instanceof HTMLImageElement) return bounded(element.getAttribute('alt'))
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement || ['textbox','combobox'].includes(element.getAttribute('role') || '') || element.hasAttribute('contenteditable')) return bounded(element.getAttribute('title') || element.getAttribute('placeholder'))
    const text = bounded(element.textContent)
    if (text) return text
    const image = element.querySelector('img[alt]')
    return bounded(image?.getAttribute('alt') || element.getAttribute('title'))
  }
  const snippet = (element: Element) => {
    const clone = element.cloneNode(true) as Element
    for (const input of [clone, ...clone.querySelectorAll('input,textarea,[contenteditable],[role="textbox"],[role="combobox"]')]) {
      if (input instanceof HTMLInputElement && !['button','submit','reset'].includes(input.type)) input.removeAttribute('value')
      if (input instanceof HTMLTextAreaElement || input.hasAttribute('contenteditable') || ['textbox','combobox'].includes(input.getAttribute('role') || '')) { input.textContent = ''; input.removeAttribute('value') }
    }
    return clone.outerHTML.slice(0, limits.snippet)
  }
  const named = (element: Element): NamedElement => ({ selector: selector(element), html: snippet(element), name: estimateName(element), nameSource: 'attributes/text estimate', description: byIds(element.getAttribute('aria-describedby')), hidden: hidden(element) })
  const allHeadings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"][aria-level]')].filter(element => !hidden(element))
  const allImages = [...document.querySelectorAll('img,input[type="image"],[role="img"]')].filter(element => !hidden(element))
  const allControls = [...document.querySelectorAll('a[href],[role="link"],input:not([type="hidden"]),select,textarea,button,[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="button"]')].filter(element => !hidden(element))
  const limitedControls = allControls.slice(0, limits.controls)
  const links = limitedControls.flatMap((element, axIndex) => {
    if (!(element instanceof HTMLAnchorElement) && element.getAttribute('role') !== 'link') return []
    let href = ''
    try { href = element.hasAttribute('href') ? new URL(element.getAttribute('href')!, document.baseURI).href : '' } catch { /* malformed destination retained as empty */ }
    return [{ ...named(element), href: href.slice(0, limits.attribute), text: bounded(element.textContent), axIndex }]
  })
  const forms = limitedControls.flatMap((element, axIndex) => {
    if (element instanceof HTMLAnchorElement || element.getAttribute('role') === 'link') return []
    const labels = element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || element instanceof HTMLButtonElement ? [...(element.labels || [])].map(label => bounded(label.textContent)) : []
    return [{ ...named(element), tag: element.tagName.toLowerCase(), type: element.getAttribute('type') || element.getAttribute('role') || element.tagName.toLowerCase(), labels, required: element.hasAttribute('required'), ariaRequired: element.getAttribute('aria-required'), ariaInvalid: element.getAttribute('aria-invalid'), axIndex }]
  })
  const main = [...document.querySelectorAll('main,[role="main"]')].find(element => !hidden(element))
  const article = [...document.querySelectorAll('article')].find(element => !hidden(element))
  const root = main || article || document.body
  const textSource = main ? 'main' : article ? 'article' : 'body'
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const pieces: string[] = []
  let length = 0, visited = 0, previousBlock: Element | null = null
  while (walker.nextNode() && visited++ < 30000 && length <= limits.text) {
    const node = walker.currentNode, parent = node.parentElement
    if (!parent || parent.closest('script,style,template,noscript,nav,header,footer,aside,form,input,textarea,select,button,[contenteditable],[role="textbox"],[role="combobox"],[hidden],[aria-hidden="true"]') || hidden(parent)) continue
    const text = bounded(node.textContent, limits.text)
    if (!text) continue
    const block = parent.closest('p,h1,h2,h3,h4,h5,h6,li,div,section,article,main,blockquote,pre')
    const separator = pieces.length ? block !== previousBlock ? '\n\n' : ' ' : ''
    pieces.push(separator + text)
    length += separator.length + text.length
    previousBlock = block
  }
  const mainText = pieces.join('').slice(0, limits.text)
  const meta = (name: string) => [...document.querySelectorAll(`meta[name="${name}" i]`)].slice(0, 10).map(element => bounded(element.getAttribute('content')))
  const truncated: string[] = []
  if (allHeadings.length > limits.headings) truncated.push(`Headings limited to ${limits.headings}.`)
  if (allImages.length > limits.images) truncated.push(`Images limited to ${limits.images}.`)
  if (allControls.length > limits.controls) truncated.push(`Links and controls limited to ${limits.controls} combined.`)
  if (length > limits.text || visited >= 30000) truncated.push(`Extracted text limited to ${limits.text} characters and 30000 text nodes.`)
  return {
    version: 1,
    headings: allHeadings.slice(0, limits.headings).map(element => ({ level: Number.isInteger(Number(element.getAttribute('aria-level') || element.tagName.slice(1))) ? Number(element.getAttribute('aria-level') || element.tagName.slice(1)) : 0, text: bounded(element.textContent), selector: selector(element), html: snippet(element) })),
    images: allImages.slice(0, limits.images).map(element => ({ selector: selector(element), html: snippet(element), tag: element.tagName.toLowerCase(), name: estimateName(element), src: bounded(element.getAttribute('src')), alt: element.getAttribute('alt') === null ? null : bounded(element.getAttribute('alt')), linked: !!element.closest('a,[role="link"]'), role: element.getAttribute('role') || '', context: bounded(element.closest('figure')?.querySelector('figcaption')?.textContent || element.closest('a')?.textContent, 300) })),
    links, forms,
    metadata: { title: bounded(document.title), description: meta('description'), language: bounded(document.documentElement.lang), canonical: [...document.querySelectorAll('link[rel~="canonical"]')].slice(0, 10).map(element => bounded(element.getAttribute('href'))), viewport: meta('viewport'), robots: meta('robots') },
    mainText, textSource,
    totals: { headings: allHeadings.length, images: allImages.length, links: allControls.filter(element => element instanceof HTMLAnchorElement || element.getAttribute('role') === 'link').length, forms: allControls.filter(element => !(element instanceof HTMLAnchorElement) && element.getAttribute('role') !== 'link').length },
    truncated,
    limitations: ['Initial rendered top-document state only; closed menus, dialogs and validation states are not opened.', 'Iframe documents and shadow-root descendants are not included in these inventories.', 'Text extraction is a bounded main/article/body heuristic. Review and edit it before readability analysis.', 'Accessible names are browser-computed where captured; unavailable names use an explicitly labelled attribute/text estimate.', 'Alternative-text quality, ambiguous link wording and heading hierarchy require contextual human judgement.'],
  }
}

/** The only browser work is reading the loaded document and its accessibility tree. */
export async function inspectPage(page: Page): Promise<PageInspection> {
  const inspection = await page.evaluate(inspectDocument, INSPECTION_LIMITS)
  let session: Awaited<ReturnType<Page['createCDPSession']>> | undefined
  let collection: Awaited<ReturnType<Page['evaluateHandle']>> | undefined
  const handles: Awaited<ReturnType<Page['evaluateHandle']>>[] = []
  try {
    session = await page.createCDPSession()
    const tree = await session.send('Accessibility.getFullAXTree', { depth: 12 })
    const names = new Map(tree.nodes.filter(node => node.backendDOMNodeId).map(node => [node.backendDOMNodeId!, { name: String(node.name?.value || '').slice(0, 2048), description: String(node.description?.value || '').slice(0, 2048), ignored: node.ignored }]))
    collection = await page.evaluateHandle(limit => [...document.querySelectorAll('a[href],[role="link"],input:not([type="hidden"]),select,textarea,button,[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="button"]')].filter(element => {const closed=element.closest('details:not([open])');return (!closed||!!closed.querySelector(':scope > summary')?.contains(element))&&!element.closest('[hidden],[aria-hidden="true"]') && getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden' && element.getClientRects().length > 0}).slice(0, limit), INSPECTION_LIMITS.controls)
    const properties = await collection.getProperties()
    const ids = new Map<number, number>()
    for (const [key, handle] of properties) {
      handles.push(handle)
      const element = handle.asElement()
      if (element && /^\d+$/.test(key)) ids.set(Number(key), await element.backendNodeId())
    }
    for (const item of [...inspection.links, ...inspection.forms]) {
      const id = ids.get(item.axIndex), named = id === undefined ? undefined : names.get(id)
      if (named) { item.name = named.ignored ? null : named.name; item.nameSource = named.ignored ? 'not exposed' : 'browser'; item.description = named.description || item.description }
    }
  } catch {
    inspection.limitations.push('Browser accessibility-tree name capture was unavailable or incomplete; estimated names are not definitive accessible-name results.')
  } finally {
    await Promise.allSettled(handles.map(handle => handle.dispose()))
    await collection?.dispose().catch(() => {})
    await session?.detach().catch(() => {})
  }
  return inspection
}
