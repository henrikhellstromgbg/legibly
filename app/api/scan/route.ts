import { NextRequest, NextResponse } from 'next/server'
import { scanAccessibility, ScanInputError, validateScanUrl } from '@/lib/scanner'

export const runtime = 'nodejs'
export const maxDuration = 60

interface PSIResult {
  lighthouseResult: {
    categories: {
      accessibility?: { score: number | null }
      performance?: { score: number | null }
    }
    audits: Record<string, {
      id: string
      score: number | null
      scoreDisplayMode: string
      displayValue?: string
    }>
  }
}

const PERFORMANCE_MAP: Record<string, string> = {
  'speed-index':              'Pages may load slower than recommended',
  'total-blocking-time':      'The page may feel unresponsive during loading',
  'cumulative-layout-shift':  'Layout shifts may impact usability',
  'largest-contentful-paint': 'Main content may take too long to appear',
  'first-contentful-paint':   'First content appears slowly',
}

function getRiskLevel(score: number): 'low' | 'medium' | 'high' {
  if (score >= 0.9) return 'low'
  if (score >= 0.6) return 'medium'
  return 'high'
}

async function fetchPSI(url: string, apiKey: string | undefined): Promise<PSIResult> {
  const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed')
  endpoint.searchParams.set('url', url)
  endpoint.searchParams.set('strategy', 'mobile')
  endpoint.searchParams.append('category', 'accessibility')
  endpoint.searchParams.append('category', 'performance')
  if (apiKey) endpoint.searchParams.set('key', apiKey)

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(25000) })
  if (!response.ok) throw new Error('PageSpeed Insights is unavailable')
  const data: PSIResult = await response.json()
  if (!data.lighthouseResult?.categories) throw new Error('PageSpeed returned no scores')
  return data
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null)
    const url = body?.url
    if (typeof url !== 'string' || !url.trim()) {
      return NextResponse.json({ error: 'Enter a website URL.' }, { status: 400 })
    }
    const target = await validateScanUrl(url)

    // Run both in parallel
    const [psiResult, axeResult] = await Promise.allSettled([
      fetchPSI(target.href, process.env.GOOGLE_PSI_API_KEY),
      scanAccessibility(target.href),
    ])

    const psi = psiResult.status === 'fulfilled' ? psiResult.value : null
    const axe = axeResult.status === 'fulfilled' ? axeResult.value : null

    if (!axe) {
      if (axeResult.status === 'rejected') console.error('Accessibility scan failed:', axeResult.reason)
      return NextResponse.json({ error: 'Could not reach this website. Please check the URL and try again.' }, { status: 422 })
    }

    const lhr = psi?.lighthouseResult
    const a11yScore = lhr?.categories?.accessibility?.score ?? null
    const perfScore = lhr?.categories?.performance?.score ?? null
    const risk = a11yScore !== null ? getRiskLevel(a11yScore)
      : axe.criticalCount + axe.seriousCount > 0 ? 'high'
      : axe.moderateCount > 0 ? 'medium' : 'low'

    // Map axe violations to our issue format
    const issues = (axe?.violations || []).map(v => ({
      id: v.id,
      title: v.help,
      description: v.description,
      impact: v.impact,
      count: v.count,
      helpUrl: v.helpUrl,
      examples: v.nodes.slice(0, 3).map(n => n.html),
    })).sort((a, b) => {
      const order = { critical: 0, serious: 1, moderate: 2, minor: 3 }
      return order[a.impact] - order[b.impact]
    })

    // Performance signals from PSI
    const performanceSignals = Object.entries(lhr?.audits || {})
      .filter(([id, a]) => PERFORMANCE_MAP[id] && a.score !== null && a.score < 0.7)
      .slice(0, 3)
      .map(([id, a]) => ({
        text: PERFORMANCE_MAP[id],
        value: a.displayValue || null,
      }))

    return NextResponse.json({
      url: target.href,
      risk,
      a11yScore: a11yScore === null ? null : Math.round(a11yScore * 100),
      perfScore: perfScore === null ? null : Math.round(perfScore * 100),
      issueCount: issues.length,
      criticalCount: issues.filter(i => i.impact === 'critical').length,
      seriousCount: issues.filter(i => i.impact === 'serious').length,
      moderateCount: issues.filter(i => i.impact === 'moderate').length,
      minorCount: issues.filter(i => i.impact === 'minor').length,
      issues,
      performanceSignals,
      scanners: {
        psi: psiResult.status === 'fulfilled',
        axe: axeResult.status === 'fulfilled',
      }
    })

  } catch (err) {
    if (err instanceof ScanInputError) {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    console.error('Scan error:', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
