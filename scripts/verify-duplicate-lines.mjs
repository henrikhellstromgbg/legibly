/** Local UI regression: duplicate counts, blank lines, options, replacement and undo. */
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
const base = process.env.LEGIBLY_REDESIGN_ORIGIN || 'http://127.0.0.1:3080'
const origin = new URL(base)
if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(origin.hostname) || origin.origin !== base) throw new Error('Use a local review server.')
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
try {
  for (const lang of ['sv', 'en']) {
    const context = await browser.createBrowserContext()
    const page = await context.newPage()
    await page.setViewport({ width: lang === 'sv' ? 390 : 1280, height: 900 })
    await page.goto(`${base}/tools/duplicate-lines?lang=${lang}`, { waitUntil: 'networkidle0' })
    const sv = lang === 'sv'
    const button = text => ({ click: () => page.evaluate(text => {
      const button = [...document.querySelectorAll('button')].find(el => el.textContent === text)
      if (!button || button.disabled) throw new Error('Expected enabled button')
      button.click()
    }, text) })
    const toggle = text => page.evaluate(text => {
      const input = [...document.querySelectorAll('label')].find(el => el.textContent.includes(text))?.querySelector('input[type=checkbox]')
      if (!input) throw new Error('Checkbox not found')
      input.click()
    }, text)
    const checkResult = async (value, message) => {
      await page.waitForFunction((value, message) => {
        const section = document.querySelector('.tool-result')
        return section?.querySelector('textarea')?.value === value && section.querySelector('[role=status]')?.textContent.includes(message)
      }, {}, value, message)
    }
    await button(sv ? 'Visa exempel' : 'Show example').click()
    const original = 'anna@example.com\nkim@example.com\nanna@example.com\nsam@example.com\nkim@example.com'
    const cleaned = 'anna@example.com\nkim@example.com\nsam@example.com'
    await checkResult(cleaned, sv ? '2 upprepade rader' : '2 repeated lines')
    assert.equal(await page.$eval('textarea:not([readonly])', el => el.value), original)
    await button(sv ? 'Fortsätt med resultatet' : 'Continue with result').click()
    await checkResult(cleaned, sv ? 'Inga dubbletter' : 'No duplicates')
    assert.equal(await page.$eval('textarea:not([readonly])', el => el.value), cleaned)
    await button(sv ? 'Ångra' : 'Undo').click()
    await checkResult(cleaned, sv ? '2 upprepade rader' : '2 repeated lines')
    assert.equal(await page.$eval('textarea:not([readonly])', el => el.value), original)
    await page.evaluate(label => { const summary = [...document.querySelectorAll('summary')].find(el => el.textContent === label); summary.click() }, sv ? 'Inställningar' : 'Settings')
    await page.locator('textarea:not([readonly])').fill('Anna\nanna\n\nAnna')
    await checkResult('Anna\nanna\n', sv ? '1 upprepad rad' : '1 repeated line')
    await toggle('Anna')
    await checkResult('Anna\n', sv ? '2 upprepade rader' : '2 repeated lines')
    await toggle(sv ? 'Bevara tomma' : 'Keep blank')
    await checkResult('Anna', sv ? '1 tom rad' : '1 blank line')
    await page.locator('textarea:not([readonly])').fill('  Anna  \nAnna')
    await checkResult('  Anna  \nAnna', sv ? 'Inga dubbletter' : 'No duplicates')
    await toggle(sv ? 'Ignorera mellanslag' : 'Ignore spaces')
    await checkResult('  Anna  ', sv ? '1 upprepad rad' : '1 repeated line')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    const columns = await page.$eval('.tool-text-workspace', el => getComputedStyle(el).gridTemplateColumns.split(' ').length)
    assert.equal(columns, lang === 'sv' ? 1 : 2)
    assert.equal(await page.$$eval('.tool-text-method[open]', els => els.length), 0)
    await page.goto(`${base}/tools/lix?lang=${lang}`, { waitUntil: 'networkidle0' })
    const english = 'The text is short and you can read it with us. We have a clear plan for the next step.'
    await page.locator('textarea').fill(english)
    await page.waitForSelector('a[href="/tools/readability"]')
    await page.click('a[href="/tools/readability"]')
    await page.waitForFunction(value => document.querySelector('textarea')?.value === value, {}, english)
    assert.equal(new URL(page.url()).searchParams.has('text'), false)
    assert.equal(await page.$$eval('#tool-input select', els => els.length), 0, 'fixed English readability has no language selector')
    console.log(`${lang}: example, unchanged input, replacement, undo, case, whitespace, blank counts, layout, scoped methods and memory-only language handoff passed`)
    await context.close()
  }
} finally { await browser.close() }
