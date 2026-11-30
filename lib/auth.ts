import { randomBytes, scrypt as deriveKey, timingSafeEqual } from 'node:crypto'
import type { Account } from './store.ts'
import type { Repository } from './repository.ts'

export const SESSION_COOKIE = 'legibly_session'
const key = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  deriveKey(password, salt, 64, { N: 16384, r: 8, p: 1 }, (error, value) => error ? reject(error) : resolve(value))
})
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length < 12 || password.length > 256) throw new Error('Use a password of 12 to 256 characters.')
  const salt = randomBytes(16).toString('hex')
  return `scrypt:${salt}:${(await key(password, salt)).toString('hex')}`
}
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  if (typeof password !== 'string' || password.length > 256) return false
  const [algorithm, salt, hash] = encoded.split(':')
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt || '') || !/^[a-f0-9]{128}$/.test(hash || '')) return false
  const actual = await key(password, salt)
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'))
}
export async function registerAccount(store: Repository, email: string, password: string): Promise<{ account: Account; token: string }> {
  const hash = await hashPassword(password)
  const account = await store.createAccount(email, hash)
  return { account, token: await store.createSession(account.id) }
}
export async function loginAccount(store: Repository, email: string, password: string): Promise<{ account: Account; token: string }> {
  const record = await store.findAccountByEmail(email)
  // Unknown accounts still do a real scrypt so the basic password path has comparable cost.
  const hash = record?.passwordHash ?? 'scrypt:00000000000000000000000000000000:' + '00'.repeat(64)
  if (!await verifyPassword(password, hash) || !record) throw new Error('Email or password is incorrect.')
  return { account: (await store.getAccount(record.id))!, token: await store.createSession(record.id) }
}
export async function authenticate(store: Repository, token: string | undefined): Promise<Account | null> {
  return token ? await store.getSession(token) : null
}
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin')
  const target = new URL(request.url)
  // Next may construct the internal URL with its listening hostname. The actual
  // Host header is the browser's target; never trust forwarded host headers here.
  const host = request.headers.get('host') || target.host
  const actualOrigin = `${target.protocol}//${host}`
  const configured = process.env.LEGIBLY_ORIGIN ? new URL(process.env.LEGIBLY_ORIGIN) : null
  const configuredMatch = configured?.host === host && origin === configured.origin
  if (!origin || origin !== actualOrigin && !configuredMatch) throw new Error('A same-origin request is required.')
}
