import { checkText } from './text.ts'
export type DiffPart = { type: 'equal' | 'added' | 'removed'; text: string }
export const DIFF_MAX_TOKENS = 1000
export const DIFF_MAX_CELLS = 500_000
/** Bounded exact LCS diff; no web comparison or plagiarism inference. */
export function diffText(before: string, after: string, mode: 'word' | 'line' = 'word'): DiffPart[] {
  checkText(before); checkText(after)
  if (before === after) return before ? [{ type: 'equal', text: before }] : []
  const tokenize = (text: string) => mode === 'line' ? (text.match(/[^\n]*\n|[^\n]+$/g) ?? []) : (text.match(/\s+|[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]/gu) ?? [])
  const a = tokenize(before), b = tokenize(after)
  let start = 0, aEnd = a.length, bEnd = b.length
  while (start < aEnd && start < bEnd && a[start] === b[start]) start++
  while (aEnd > start && bEnd > start && a[aEnd - 1] === b[bEnd - 1]) { aEnd--; bEnd-- }
  const n = aEnd - start, m = bEnd - start
  if (n > DIFF_MAX_TOKENS || m > DIFF_MAX_TOKENS || (n + 1) * (m + 1) > DIFF_MAX_CELLS) throw new RangeError('This comparison is too large. Compare shorter sections or choose line diff.')
  const table = new Uint16Array((n + 1) * (m + 1)), stride = m + 1
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i * stride + j] = a[start + i] === b[start + j] ? table[(i + 1) * stride + j + 1] + 1 : Math.max(table[(i + 1) * stride + j], table[i * stride + j + 1])
  const result: DiffPart[] = []
  const append = (type: DiffPart['type'], text: string) => { if (!text) return; const previous = result.at(-1); if (previous?.type === type) previous.text += text; else result.push({ type, text }) }
  append('equal', a.slice(0, start).join(''))
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[start + i] === b[start + j]) { append('equal', a[start + i]); i++; j++ }
    else if (i < n && (j === m || table[(i + 1) * stride + j] >= table[i * stride + j + 1])) { append('removed', a[start + i]); i++ }
    else { append('added', b[start + j]); j++ }
  }
  append('equal', a.slice(aEnd).join(''))
  return result
}
