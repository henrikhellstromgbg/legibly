import test from 'node:test'
import assert from 'node:assert/strict'
import { LIX_BANDS, FLESCH_BANDS, readabilityBand } from './readability-bands.ts'
test('display bands have explicit boundaries, with exact cutoffs in the next band', () => {
 assert.equal(readabilityBand(24.999,'lix'),LIX_BANDS[0])
 for(const band of LIX_BANDS)assert.equal(readabilityBand(band.min,'lix'),band)
 assert.equal(readabilityBand(60,'lix')?.label.sv,'Extremt svår')
 for(const band of FLESCH_BANDS.slice(1))assert.equal(readabilityBand(band.min,'flesch'),band)
 assert.equal(readabilityBand(29.99,'flesch')?.label.en,'Very difficult')
 assert.equal(readabilityBand(-5,'flesch'),FLESCH_BANDS[0])
 assert.equal(readabilityBand(117.16,'flesch'),FLESCH_BANDS.at(-1))
 for(const value of [null,NaN,Infinity])assert.equal(readabilityBand(value,'flesch'),null)
})
