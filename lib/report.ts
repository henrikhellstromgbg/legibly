import type { Finding, FindingGroup, Impact, PageScan, ScanReport, ViewportName } from './scan-types.ts'

const GUIDANCE: Record<string, { en: string; sv: string }> = {
  label: {
    en: 'Give this input a descriptive visible label connected with for/id, or an appropriate accessible name. Verify that the name still makes sense when read without surrounding text.',
    sv: 'Ge fältet en beskrivande synlig etikett kopplad med for/id, eller ett lämpligt tillgängligt namn. Kontrollera att namnet är begripligt utan omgivande text.',
  },
  'image-alt': {
    en: 'Describe the purpose of an informative image in its alt text. Use alt="" only for decorative images. For linked images, describe the link destination or action.',
    sv: 'Beskriv syftet med en informationsbärande bild i alt-texten. Använd alt="" endast för dekorativa bilder. För länkade bilder ska texten beskriva målet eller handlingen.',
  },
  'button-name': {
    en: 'Give this button an accessible name that describes its action, preferably visible button text. For an icon-only button, add a concise aria-label and check the visible context.',
    sv: 'Ge knappen ett tillgängligt namn som beskriver handlingen, helst med synlig knapptext. En ikonknapp kan få en kort aria-label; kontrollera också sammanhanget.',
  },
  'link-name': {
    en: 'Give this link meaningful visible text or another accessible name that identifies its destination. Avoid empty links and unexplained icon links.',
    sv: 'Ge länken en begriplig synlig text eller ett annat tillgängligt namn som beskriver målet. Undvik tomma länkar och ikonlänkar utan förklaring.',
  },
  'color-contrast': {
    en: 'Adjust the text or background colours until the applicable contrast requirement is met. Check the actual rendered background, font size and weight, including hover and focus states.',
    sv: 'Ändra textens eller bakgrundens färg tills det tillämpliga kontrastkravet uppfylls. Kontrollera den faktiska bakgrunden, textstorleken och vikten, även vid hovring och fokus.',
  },
  'target-size': {
    en: 'Increase the interactive target or its spacing so it meets the applicable target-size requirement. Check the rule evidence and exceptions before changing the layout.',
    sv: 'Öka den klickbara ytan eller avståndet till andra mål så att det tillämpliga storlekskravet uppfylls. Läs regelns belägg och undantag innan layouten ändras.',
  },
  'aria-valid-attr-value': {
    en: 'Correct the ARIA value shown in the evidence using the permitted values for that attribute. Prefer a native HTML control where possible, then retest the exposed name, role and state.',
    sv: 'Rätta ARIA-värdet i belägget med ett tillåtet värde för attributet. Använd i första hand ett inbyggt HTML-element och testa sedan namn, roll och tillstånd igen.',
  },
  'aria-allowed-attr': {
    en: 'Remove the unsupported ARIA attribute or use an element/role that supports it. Prefer native HTML semantics and retest the control with a keyboard and assistive technology.',
    sv: 'Ta bort ARIA-attributet som inte stöds eller använd ett element/en roll som stöder det. Föredra inbyggd HTML-semantik och testa med tangentbord och hjälpmedel.',
  },
  'html-has-lang': {
    en: 'Set a valid lang attribute on the html element for the page’s main language. Mark passages in another language separately where needed.',
    sv: 'Ange ett giltigt lang-attribut på html-elementet för sidans huvudspråk. Märk vid behov upp avsnitt som har ett annat språk.',
  },
  'select-name': {
    en: 'Connect a descriptive label to this select element with for/id, or supply an appropriate accessible name. Confirm that the selected value and purpose are both understandable.',
    sv: 'Koppla en beskrivande etikett till select-elementet med for/id eller ange ett lämpligt tillgängligt namn. Kontrollera att både valt värde och syfte är begripliga.',
  },
}

export function guidanceFor(ruleId: string): { en: string; sv: string } {
  return GUIDANCE[ruleId] ?? {
    en: 'Inspect the captured selector, HTML and rule explanation. Correct the cause described by this rule, then rescan the same page, viewport and state. Check the linked reference for requirements and exceptions.',
    sv: 'Granska väljaren, HTML-utdraget och regelns förklaring. Rätta orsaken som regeln beskriver och skanna samma sida, visningsstorlek och tillstånd igen. Läs den länkade referensen för krav och undantag.',
  }
}

const priority: Record<Impact, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 }

/** Group by rule, not presumed component identity. Every observation remains inspectable. */
export function createReport(pages: PageScan[], selectedUrls?: string[], viewports?: ViewportName[]): ScanReport {
  // An accidentally repeated observation is not an extra test or extra evidence.
  pages = [...new Map(pages.map(page => [JSON.stringify([page.url, page.viewport.name, page.state, page.engine.version, page.scannedAt]), page])).values()]
  const grouped = new Map<string, FindingGroup>()
  const uniqueObservations = new Set<string>()
  for (const page of pages) {
    if (page.status !== 'completed') continue
    for (const finding of page.violations) {
      const observation = JSON.stringify([page.url, page.viewport.name, page.state, finding.id])
      if (uniqueObservations.has(observation)) continue
      uniqueObservations.add(observation)
      let group = grouped.get(finding.id)
      if (!group) {
        group = {
          key: `rule:${finding.id}`, ruleId: finding.id, title: finding.title, impact: finding.impact,
          guidance: finding.guidance, helpUrl: finding.helpUrl, tags: [...finding.tags],
          affectedElements: 0, occurrences: [],
        }
        grouped.set(finding.id, group)
      }
      group.affectedElements += finding.count
      group.occurrences.push({ url: page.url, viewport: page.viewport.name, state: page.state, nodes: finding.nodes, count: finding.count })
    }
  }
  const completed = pages.filter(page => page.status === 'completed')
  const groups = [...grouped.values()].sort((a, b) => (a.impact ? priority[a.impact] : 4) - (b.impact ? priority[b.impact] : 4) || a.ruleId.localeCompare(b.ruleId))
  return {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    scope: {
      selectedUrls: [...new Set(selectedUrls ?? pages.map(page => page.url))],
      viewports: [...new Set(viewports ?? pages.map(page => page.viewport.name))],
      states: [...new Set(pages.map(page => page.state))],
      notTested: [...new Set(pages.flatMap(page => page.notTested))],
    },
    pages, groups,
    summary: {
      completed: completed.length, failed: pages.length - completed.length,
      failedRules: groups.length,
      affectedElements: groups.reduce((total, group) => total + group.affectedElements, 0),
      reviewChecks: completed.reduce((total, page) => total + page.incomplete.length, 0),
      passedChecks: completed.reduce((total, page) => total + page.passes.length, 0),
    },
  }
}

/** Kept separate from confirmed failures; incomplete observations are not passes. */
export function reviewGuidance(finding: Finding): Finding {
  return { ...finding, guidance: {
    en: `Further review required. ${finding.guidance.en} This observation is inconclusive; confirm the result in the tested state before treating it as a failure or a pass.`,
    sv: `Behöver granskas vidare. ${finding.guidance.sv} Kontrollera resultatet i det testade tillståndet innan det räknas som ett fel eller en godkänd kontroll.`,
  } }
}
