import test from 'node:test'
import assert from 'node:assert/strict'
import { parseColour } from './colour.ts'
import { simulateColour } from './colour-vision.ts'
import { analyseVisionPalette, colourToOklab, oklabColourDistance, VISION_DISTINCTION_THRESHOLDS } from './colour-distinction.ts'
const near = (actual: number, expected: number, tolerance = 1e-7) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`)

test('OKLab reference primaries and neutral endpoints use the author’s published coefficients', () => {
  const red = colourToOklab(parseColour('#ff0000'))
  near(red[0], 0.6279553606); near(red[1], 0.2248630611); near(red[2], 0.1258462985)
  const white = colourToOklab(parseColour('#ffffff')), black = colourToOklab(parseColour('#000000'))
  near(white[0], 1); near(white[1], 0); near(white[2], 0)
  assert.deepEqual(black, [0, 0, 0])
  near(oklabColourDistance(parseColour('#000000'), parseColour('#ffffff')), 1)
})
test('default red and green are distinct normally and converge in the actual protan and deutan simulations', () => {
  const colours = ['#d83038', '#14854b', '#005fcc', '#ffffff'].map(parseColour)
  const result = analyseVisionPalette(colours)
  assert.deepEqual(result.rows.map(row => row.id), ['normal', 'protan', 'deutan', 'tritan'])
  for (const row of result.rows.slice(1)) assert.deepEqual(row.colours, colours.map(colour => simulateColour(colour, row.id as 'protan' | 'deutan' | 'tritan')))
  const pair = result.warnings.filter(warning => warning.first === 0 && warning.second === 1)
  assert.deepEqual(pair.map(warning => warning.type), ['protan', 'deutan'])
  near(pair[0].normalDistance, 0.3058903036879166)
  near(pair[0].simulatedDistance, 0.12490729518642307)
  near(pair[1].simulatedDistance, 0.0679943986072564)
  assert.ok(pair.every(warning => warning.normalDistance >= 0.20 && warning.simulatedDistance < 0.15))
  assert.deepEqual(VISION_DISTINCTION_THRESHOLDS, { normallyDistinct: 0.20, simulatedSimilar: 0.15 })
})
test('identical and already similar colours, zero strength and distinct black/white do not create warnings', () => {
  for (const values of [['#ffffff', '#ffffff'], ['#777777', '#787878'], ['#000000', '#ffffff']]) assert.deepEqual(analyseVisionPalette(values.map(parseColour)).warnings, [])
  assert.deepEqual(analyseVisionPalette(['#d83038', '#14854b'].map(parseColour), 0).warnings, [])
  assert.equal(analyseVisionPalette([parseColour('#000000')]).rows.length, 4)
})
test('alpha is compared on white and input/strength limits fail explicitly', () => {
  near(oklabColourDistance(parseColour('#00000000'), parseColour('#ffffff')), 0)
  near(oklabColourDistance(parseColour('rgba(0,0,0,0.5)'), parseColour('rgb(127.5 127.5 127.5)')), 0)
  assert.deepEqual(analyseVisionPalette(['#ff000000', '#00ff0000'].map(parseColour)).warnings, [])
  assert.throws(() => analyseVisionPalette([])); assert.throws(() => analyseVisionPalette(Array(13).fill(parseColour('#000000'))))
  for (const strength of [-1, 1.1, Infinity, NaN]) assert.throws(() => analyseVisionPalette([parseColour('#000000')], strength))
  assert.throws(() => colourToOklab({ r: 256, g: 0, b: 0, a: 1 }))
})
