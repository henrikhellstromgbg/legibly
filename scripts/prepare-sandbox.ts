/** Explicit operator action: creates a billable trusted build VM and snapshot. Never runs customer pages. */
import { Sandbox } from '@vercel/sandbox'
import { readFile } from 'node:fs/promises'
import { SANDBOX_SOURCE_FILES } from '../lib/sandbox-runner.ts'

if (!process.argv.includes('--create-snapshot')) throw new Error('Pass --create-snapshot explicitly after reviewing Vercel Sandbox costs.')
const credentials = process.env.VERCEL_TOKEN && process.env.VERCEL_TEAM_ID && process.env.VERCEL_PROJECT_ID ? { token: process.env.VERCEL_TOKEN, teamId: process.env.VERCEL_TEAM_ID, projectId: process.env.VERCEL_PROJECT_ID } : {}
const sandbox = await Sandbox.create({ ...credentials, timeout: 300000, resources: { vcpus: 2 }, ports: [], region: 'fra1', env: { VERCEL: '1' } })
try {
  await sandbox.writeFiles([{ path: '/vercel/sandbox/package.json', content: Buffer.from(JSON.stringify({ private: true, type: 'module', dependencies: { 'puppeteer-core': '24.40.0', '@sparticuz/chromium': '143.0.4', 'axe-core': '4.11.2' } })) }])
  const install = await sandbox.runCommand('npm', ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', '/vercel/sandbox'], { timeoutMs: 180000 })
  if (install.exitCode !== 0) throw new Error('Scanner dependencies failed to install.')
  await sandbox.writeFiles(await Promise.all(SANDBOX_SOURCE_FILES.map(async file => ({ path: `/vercel/sandbox/${file}`, content: await readFile(file) }))))
  const imports = await sandbox.runCommand({ cmd: 'node', cwd: '/vercel/sandbox', args: ['--input-type=module', '-e', "await import('./lib/scanner.ts'); await import('./lib/page-inspection.ts'); console.log('shared scanner imports verified')"], signal: AbortSignal.timeout(15000) })
  if (imports.exitCode !== 0) throw new Error(`Shared scanner import failed: ${(await imports.stderr()).slice(-1000)}`)
  const check = await sandbox.runCommand({ cmd: 'node', cwd: '/vercel/sandbox', args: ['--input-type=module', '-e', "import c from '@sparticuz/chromium'; import p from 'puppeteer-core'; const b=await p.launch({executablePath:await c.executablePath(),args:c.args,headless:true}); await b.close()"], signal: AbortSignal.timeout(45000) })
  if (check.exitCode !== 0) throw new Error(`Prepared Chromium launch failed: ${(await check.stderr()).slice(-1000)}`)
  // Snapshot has no application inputs or secrets. Runtime always replaces its network policy.
  await sandbox.update({ networkPolicy: { allow: [] } })
  const snapshot = await sandbox.snapshot({ expiration: 30 * 86400000 })
  console.log(`LEGIBLY_SANDBOX_SNAPSHOT_ID=${snapshot.snapshotId}`)
} finally { await sandbox.stop() }
