# Legibly

Website accessibility checks and manual audit requests, built with Next.js.

## Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open the URL printed by Next.js. If another project uses port 3000, run
`npm run dev -- --port 3002` and open http://localhost:3002.

## Integrated scanner

The website and scanner are one project. `/api/scan` calls `lib/scanner.ts`
directly; `legibly-scanner`, Render, and `SCANNER_URL` are no longer required.
The original sibling repository is preserved but is not used by this app.

The scanner opens the submitted public HTTP(S) URL in headless Chromium and
runs axe-core WCAG 2.1 A/AA checks. It limits concurrent browser instances,
bounds scan and queue times, and closes browsers after success or failure.
Private network URLs are rejected.

Local development uses installed Chrome, or set `PUPPETEER_EXECUTABLE_PATH`
to a Chromium executable. Linux serverless deployments use the bundled
`@sparticuz/chromium` browser. The route requires a Node.js runtime and allows
60 seconds of execution; the hosting plan must support that duration and the
browser package size. Hosted deployment has not been verified locally.

`GOOGLE_PSI_API_KEY` optionally supplies Google PageSpeed Insights scores.
Accessibility findings still work when PageSpeed is unavailable; missing scores
are displayed as unavailable. Automated findings do not establish legal
compliance or replace a manual accessibility audit.

`RESEND_API_KEY` is required for sending manual audit requests.

## Validation

```bash
npm run lint
npx tsc --noEmit
npm run build
node --test lib/scanner.test.ts
```

The scanner tests use Node.js 22.18+ native TypeScript support.
