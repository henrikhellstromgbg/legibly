import assert from 'node:assert/strict'
import test from 'node:test'
import { scanHostedSandbox, sandboxNetworkPolicy, SANDBOX_SOURCE_FILES, type SandboxInstance } from './sandbox-runner.ts'
import type { PageScan } from './scan-types.ts'
const config = { snapshotId: 'snap_test', gatewayOrigin: 'https://preview.example.com', secret: 'scanner-secret-longer-than-thirty-two-characters', protectionBypass: 'native-only-secret' }
const report = { schemaVersion: 1, url: 'https://example.com/', status: 'completed', violations: [], incomplete: [], viewport: { name: 'desktop' } } as unknown as PageScan

test('native firewall allows one exact gateway POST then denies all other paths without wildcard or subnet bypass', () => {
  assert.deepEqual(sandboxNetworkPolicy(config.gatewayOrigin, config.protectionBypass), { allow: { 'preview.example.com': [
    { match: { path: { exact: '/api/scanner/fetch' }, method: ['POST'] }, transform: [{ headers: { Host: 'preview.example.com', 'x-vercel-protection-bypass': config.protectionBypass } }] },
    { response: { statusCode: 403 } },
  ] } })
  for (const origin of ['http://example.com', 'https://example.com/path', 'https://user:pass@example.com', 'https://*.example.com', 'https://example.com:8443']) assert.throws(() => sandboxNetworkPolicy(origin))
})
test('runner uploads only allowlisted code and bounded capability, never controller or database secrets; always stops', async () => {
  let stopped = false
  const files: { path: string; content: Buffer }[] = []
  const instance: SandboxInstance = { writeFiles: async input => { files.push(...input) }, runCommand: async () => ({ exitCode: 0, stdout: async () => JSON.stringify(report) }), stop: async () => { stopped = true } }
  const result = await scanHostedSandbox(report.url, {}, { jobId: 'job-1' }, { config, source: async file => Buffer.from(file), create: async options => {
    assert.deepEqual(options.env, { VERCEL: '1' }); assert.deepEqual(options.ports, []); assert.equal(options.timeout, 100000)
    return instance
  } })
  assert.equal(result.status, 'completed'); assert.ok(stopped)
  assert.equal(files.length, SANDBOX_SOURCE_FILES.length + 1)
  assert.ok(!files.some(file => file.content.includes(config.secret) || file.content.includes(config.protectionBypass)))
})
test('runner stops on source failure, process failure, invalid and oversized output', async () => {
  for (const mode of ['source', 'process', 'invalid', 'oversized']) {
    let stopped = false
    const instance: SandboxInstance = { writeFiles: async () => {}, runCommand: async () => ({ exitCode: mode === 'process' ? 1 : 0, stdout: async () => mode === 'oversized' ? 'x'.repeat(5 * 1024 * 1024 + 1) : '{}' }), stop: async () => { stopped = true } }
    await assert.rejects(scanHostedSandbox(report.url, {}, { jobId: 'job' }, { config, source: async () => { if (mode === 'source') throw new Error('source unavailable'); return Buffer.from('source') }, create: async () => instance }))
    assert.ok(stopped, mode)
  }
})
