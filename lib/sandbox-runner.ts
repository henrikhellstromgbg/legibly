import { readFile } from 'node:fs/promises'
import { Sandbox, type NetworkPolicy } from '@vercel/sandbox'
import { GATEWAY_PATH, issueGatewayCapability } from './sandbox-gateway.ts'
import type { PageScan, ScanOptions } from './scan-types.ts'

export const SANDBOX_SOURCE_FILES = ['lib/scanner.ts', 'lib/report.ts', 'lib/scan-types.ts', 'lib/page-inspection.ts', 'lib/network.ts', 'lib/lighthouse.ts', 'lib/lighthouse-types.ts', 'scripts/lighthouse-worker.mjs', 'scripts/sandbox-page.mjs'] as const
export const SANDBOX_TIMEOUT_MS = 100000
export const SANDBOX_OUTPUT_BYTES = 5 * 1024 * 1024
export type SandboxConfig = { snapshotId: string; gatewayOrigin: string; secret: string; protectionBypass?: string }
export function sandboxNetworkPolicy(origin: string, protectionBypass?: string): NetworkPolicy {
  const url = new URL(origin)
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash || !/^[a-z0-9.-]+$/i.test(url.hostname)) throw new Error('Scanner gateway must be one exact HTTPS origin.')
  return { allow: { [url.hostname]: [
    { match: { path: { exact: GATEWAY_PATH }, method: ['POST'] }, transform: [{ headers: { Host: url.hostname, ...(protectionBypass ? { 'x-vercel-protection-bypass': protectionBypass } : {}) } }] },
    { response: { statusCode: 403 } },
  ] } }
}
function environmentConfig(): SandboxConfig {
  const snapshotId = process.env.LEGIBLY_SANDBOX_SNAPSHOT_ID
  const gatewayOrigin = process.env.LEGIBLY_SANDBOX_GATEWAY_ORIGIN
  const secret = process.env.LEGIBLY_SANDBOX_GATEWAY_SECRET
  if (!snapshotId || !gatewayOrigin || !secret) throw new Error('Hosted scanner requires a prepared snapshot and authenticated gateway configuration.')
  return { snapshotId, gatewayOrigin, secret, protectionBypass: process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
}
type CreateOptions = NonNullable<Parameters<typeof Sandbox.create>[0]>
export type SandboxInstance = {
  writeFiles(files: { path: string; content: Buffer }[]): Promise<unknown>
  runCommand(command: string, args: string[], options: { timeoutMs: number }): Promise<{ exitCode: number | null; stdout(): Promise<string> }>
  stop(): Promise<unknown>
}
type RunnerDependencies = { config?: SandboxConfig; create?: (options: CreateOptions) => Promise<SandboxInstance>; source?: (file: string) => Promise<Buffer> }

// Literal paths keep Next's file tracer bounded to the trusted runner sources.
function sourceFile(file: string): Promise<Buffer> {
  switch (file) {
    case 'lib/scanner.ts': return readFile(`${process.cwd()}/lib/scanner.ts`)
    case 'lib/report.ts': return readFile(`${process.cwd()}/lib/report.ts`)
    case 'lib/scan-types.ts': return readFile(`${process.cwd()}/lib/scan-types.ts`)
    case 'lib/page-inspection.ts': return readFile(`${process.cwd()}/lib/page-inspection.ts`)
    case 'lib/network.ts': return readFile(`${process.cwd()}/lib/network.ts`)
    case 'lib/lighthouse.ts': return readFile(`${process.cwd()}/lib/lighthouse.ts`)
    case 'lib/lighthouse-types.ts': return readFile(`${process.cwd()}/lib/lighthouse-types.ts`)
    case 'scripts/lighthouse-worker.mjs': return readFile(`${process.cwd()}/scripts/lighthouse-worker.mjs`)
    case 'scripts/sandbox-page.mjs': return readFile(`${process.cwd()}/scripts/sandbox-page.mjs`)
    default: throw new Error('Unknown trusted scanner source.')
  }
}

/** A single page/viewport in a short-lived VM; caller checkpoints durable jobs between units. */
export async function scanHostedSandbox(url: string, options: ScanOptions, context: { jobId: string }, dependencies: RunnerDependencies = {}): Promise<PageScan> {
  const config = dependencies.config ?? environmentConfig()
  const networkPolicy = sandboxNetworkPolicy(config.gatewayOrigin, config.protectionBypass)
  const capability = issueGatewayCapability(context.jobId, config.secret)
  const sandbox = await (dependencies.create ?? (params => Sandbox.create(params)))({
    source: { type: 'snapshot', snapshotId: config.snapshotId }, timeout: SANDBOX_TIMEOUT_MS,
    resources: { vcpus: 2 }, ports: [], networkPolicy, env: { VERCEL: '1' }, region: 'fra1',
  })
  try {
    const files = await Promise.all(SANDBOX_SOURCE_FILES.map(async file => ({ path: `/vercel/sandbox/${file}`, content: await (dependencies.source ?? sourceFile)(file) })))
    files.push({ path: '/vercel/sandbox/scan-input.json', content: Buffer.from(JSON.stringify({ url, options, gateway: `${config.gatewayOrigin}${GATEWAY_PATH}`, capability })) })
    await sandbox.writeFiles(files)
    const command = await sandbox.runCommand('node', ['/vercel/sandbox/scripts/sandbox-page.mjs'], { timeoutMs: 85000 })
    if (command.exitCode !== 0) throw new Error('The isolated scanner process failed.')
    const output = await command.stdout()
    if (Buffer.byteLength(output) > SANDBOX_OUTPUT_BYTES) throw new Error('Scanner output exceeded its evidence limit.')
    const result = JSON.parse(output) as PageScan
    if (result.schemaVersion !== 1 || result.url !== url || !['completed', 'failed', 'blocked', 'timeout'].includes(result.status) || !Array.isArray(result.violations) || !Array.isArray(result.incomplete) || result.viewport?.name !== (options.viewport ?? 'desktop')) throw new Error('The isolated scanner returned an invalid report.')
    return result
  } finally { await sandbox.stop() }
}
