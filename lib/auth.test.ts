import assert from 'node:assert/strict'
import test from 'node:test'
import { assertSameOrigin, authenticate, hashPassword, loginAccount, registerAccount, verifyPassword } from './auth.ts'
import { Store } from './store.ts'

test('passwords use salted scrypt and do not accept short or unbounded input', async () => {
  const password = 'a sufficiently long passphrase'
  const first = await hashPassword(password), second = await hashPassword(password)
  assert.notEqual(first, second)
  assert.ok(!first.includes(password))
  assert.equal(await verifyPassword(password, first), true)
  assert.equal(await verifyPassword('wrong password', first), false)
  assert.equal(await verifyPassword(password, 'broken'), false)
  await assert.rejects(hashPassword('short'))
  await assert.rejects(hashPassword('x'.repeat(257)))
})

test('registration/login normalise email, return public account and revoke sessions', async () => {
  const store = new Store(':memory:')
  try {
    const registered = await registerAccount(store, ' Owner@Example.com ', 'a sufficiently long passphrase')
    assert.equal(registered.account.email, 'owner@example.com')
    assert.equal(registered.account.plan, 'preview')
    assert.equal(registered.account.emailVerified, false)
    assert.equal(registered.account.emailAlerts, false)
    assert.ok(!('passwordHash' in registered.account))
    assert.equal((await authenticate(store, registered.token))?.id, registered.account.id)
    const loggedIn = await loginAccount(store, 'OWNER@example.com', 'a sufficiently long passphrase')
    assert.notEqual(loggedIn.token, registered.token)
    await assert.rejects(loginAccount(store, 'owner@example.com', 'wrong password'), /incorrect/)
    await assert.rejects(loginAccount(store, 'unknown@example.com', 'wrong password'), /incorrect/)
    await assert.rejects(registerAccount(store, 'owner@example.com', 'a sufficiently long passphrase'), /already exists/)
    store.revokeSession(loggedIn.token)
    assert.equal(await authenticate(store, loggedIn.token), null)
    assert.equal(await authenticate(store, undefined), null)
  } finally { store.close() }
})

test('mutations require explicit same-origin browser intent', () => {
  const url = 'https://legibly.se/api/sites'
  assert.doesNotThrow(() => assertSameOrigin(new Request(url, { method: 'POST', headers: { origin: 'https://legibly.se' } })))
  assert.throws(() => assertSameOrigin(new Request(url, { method: 'POST', headers: { origin: 'https://attacker.example' } })), /same-origin/)
  assert.throws(() => assertSameOrigin(new Request(url, { method: 'POST' })), /same-origin/)
  assert.throws(() => assertSameOrigin(new Request(url, { method: 'POST', headers: { origin: 'null' } })), /same-origin/)
})


test('same-origin guard uses the actual Host when Next constructs an internal listening URL', () => {
  assert.doesNotThrow(() => assertSameOrigin(new Request('http://localhost:3002/api/account', {method:'POST',headers:{Host:'127.0.0.1:3002',Origin:'http://127.0.0.1:3002'}})))
  assert.throws(() => assertSameOrigin(new Request('http://localhost:3002/api/account', {method:'POST',headers:{Host:'127.0.0.1:3002',Origin:'https://attacker.example'}})))
})

test('authentication awaits an asynchronous repository before returning account or session state', async () => {
  const store = new Store(':memory:')
  const repository = new Proxy(store, {
    get(target, property) {
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? (...args: unknown[]) => Promise.resolve().then(() => Reflect.apply(value, target, args)) : value
    },
  }) as unknown as import('./repository.ts').Repository
  try {
    const registered = await registerAccount(repository, 'async@example.com', 'a sufficiently long passphrase')
    assert.equal(typeof registered.token, 'string')
    assert.equal(registered.account.email, 'async@example.com')
    assert.equal((await authenticate(repository, registered.token))?.id, registered.account.id)
    const loggedIn = await loginAccount(repository, registered.account.email, 'a sufficiently long passphrase')
    await repository.revokeSession(loggedIn.token)
    assert.equal(await authenticate(repository, loggedIn.token), null)
  } finally { store.close() }
})
