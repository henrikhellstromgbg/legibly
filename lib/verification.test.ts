import test from 'node:test'
import assert from 'node:assert/strict'
import {verifyDomain} from './verification.ts'
const token='a'.repeat(43)
test('DNS verification joins split TXT strings, compares exact token and uses the site host',async()=>{
 assert.equal(await verifyDomain('https://example.com',token,async host=>{assert.equal(host,'_legibly.example.com');return [[token.slice(0,20),token.slice(20)]]}),true)
 assert.equal(await verifyDomain('https://example.com',token,async()=>[['wrong']]),false)
 assert.equal(await verifyDomain('https://example.com',token,async()=>{throw new Error('NXDOMAIN')}),false)
})
