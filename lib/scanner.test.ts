import assert from 'node:assert/strict'
import test from 'node:test'

// A URL keeps this runnable with Node's native TypeScript support and no test dependency.
const { validateScanUrl, ScanInputError } = await import(new URL('./scanner.ts', import.meta.url).href) as typeof import('./scanner')

test('rejects malformed and non-web URLs before launching a browser', async () => {
  for (const url of ['', 'not a url', 'file:///etc/passwd', 'ftp://example.com', 'javascript:alert(1)', 'data:text/html,test']) {
    await assert.rejects(validateScanUrl(url), ScanInputError, url)
  }
})

test('rejects embedded credentials', async () => {
  await assert.rejects(validateScanUrl('https://user:password@example.com'), ScanInputError)
})

test('rejects loopback, private, link-local and non-public IPv4 targets', async () => {
  for (const host of ['0.0.0.0', '127.0.0.1', '127.99.0.1', '10.0.0.1', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '198.18.0.1', '224.0.0.1', '255.255.255.255', '2130706433', '0x7f000001']) {
    await assert.rejects(validateScanUrl(`http://${host}`), ScanInputError, host)
  }
})

test('rejects loopback, private, mapped and link-local IPv6 targets', async () => {
  for (const host of ['::1', '::', '::ffff:127.0.0.1', '::ffff:10.0.0.1', 'fc00::1', 'fd00::1', 'fe80::1', '2001:db8::1']) {
    await assert.rejects(validateScanUrl(`http://[${host}]`), ScanInputError, host)
  }
})

test('accepts public literal addresses without depending on external DNS', async () => {
  assert.equal((await validateScanUrl('https://8.8.8.8/test')).href, 'https://8.8.8.8/test')
  assert.equal((await validateScanUrl('https://[2606:4700:4700::1111]/')).hostname, '[2606:4700:4700::1111]')
})
