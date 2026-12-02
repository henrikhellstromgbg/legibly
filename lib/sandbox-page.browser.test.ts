import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import type { PageScan } from './scan-types.ts'

const run = promisify(execFile)
const root = fileURLToPath(new URL('../', import.meta.url))
const chrome = process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const html = '<!doctype html><html lang="en"><head><title>Fixture</title></head><body><main><h1>Fixture</h1><label>Name<input></label><p>Loaded public fixture.</p></main></body></html>'

// Exercise the real Sandbox orchestration without hosted credentials or outbound
// target requests. Only the Linux binary selection and gateway transport are replaced.
async function scanFixture(mode: 'redirect' | 'http' | 'resource-limit' | 'timeout' | 'network-policy', includeLighthouse = false): Promise<PageScan> {
  const input = { url: 'https://fixture.example/', options: { viewport: 'desktop', includeLighthouse }, gateway: 'https://gateway.invalid/', capability: 'fixture-only' }
  let source = await readFile(new URL('../scripts/sandbox-page.mjs', import.meta.url), 'utf8')
  source = source.replaceAll("from '../lib/", `from '${new URL('../lib/', import.meta.url).href}`)
    .replace("JSON.parse(await readFile('/vercel/sandbox/scan-input.json', 'utf8'))", JSON.stringify(input))
    .replace("const args = chromium.args.filter(flag => !['--allow-running-insecure-content', '--disable-web-security', '--disable-site-isolation-trials'].includes(flag))", 'const args = []')
    .replace('await chromium.executablePath()', JSON.stringify(chrome))
  const gateway = `
    globalThis.fetch = async (target, options) => {
      if (target !== 'https://gateway.invalid/') throw new Error('Unexpected outbound target');
      const request = JSON.parse(options.body), mode = ${JSON.stringify(mode)};
      if (['resource-limit','timeout','network-policy'].includes(mode)) return Response.json({code:mode},{status:422});
      if (mode === 'redirect' && request.url === 'https://fixture.example/') return Response.json({status:302,headers:{location:'https://www.fixture.example/'},bodyBase64:''});
      return Response.json({status:mode === 'http'?403:200,headers:{'content-type':'text/html'},bodyBase64:Buffer.from(${JSON.stringify(html)}).toString('base64')});
    };
  `
  const { stdout } = await run(process.execPath, ['--input-type=module', '--eval', gateway + source], { cwd: root, timeout: 45000, maxBuffer: 2 * 1024 * 1024 })
  return JSON.parse(stdout) as PageScan
}

test('Sandbox runner retains a successfully redirected page as a useful axe report', async () => {
  const page = await scanFixture('redirect')
  assert.equal(page.status, 'completed')
  assert.equal(page.finalUrl, 'https://www.fixture.example/')
  assert.ok(page.passes.length > 0)
  assert.ok(page.inspection)
})

test('Sandbox runner exposes a blocked HTTP response instead of claiming accessibility results', async () => {
  const page = await scanFixture('http', true)
  assert.equal(page.status, 'blocked')
  assert.equal(page.error, 'The page returned HTTP 403.')
  assert.deepEqual(page.violations, [])
  assert.deepEqual(page.passes, [])
  assert.equal(page.lighthouse?.status, 'unavailable')
})

test('Sandbox runner keeps gateway resource, timeout and network denials distinct', async () => {
  for (const [mode, status, message] of [
    ['resource-limit', 'blocked', 'The page exceeded the scan resource budget.'],
    ['timeout', 'timeout', 'The page exceeded the scan time limit.'],
    ['network-policy', 'blocked', 'The page was blocked by the public-network safety policy.'],
  ] as const) {
    const page = await scanFixture(mode)
    assert.equal(page.status, status)
    assert.equal(page.error, message)
    assert.deepEqual(page.passes, [])
    assert.equal(page.inspection, undefined)
  }
})
