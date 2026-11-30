# Shared public site configuration

Review findings 8–10 are addressed by `lib/site-config.ts`, a dependency-free public configuration module re-exported from `lib/site.ts`. Keeping the values in a leaf module lets host validation and analytics reuse them without introducing a `site.ts` / `hosts.ts` import cycle.

- `PUBLIC_HOSTS` defines the Swedish and English apex domains once.
- `CONTACT_EMAIL` supplies privacy and footer contact links for both domains.
- `SITE_ROUTES` and `siteRoute(locale, route)` define the translated guide index and readability-tool routes. The header language switch uses these routes, including switching between the Swedish LIX tool and English readability tool.
- Canonical origins derive from `PUBLIC_HOSTS`; host validation and analytics share the same apex allowlist. Existing www redirects, explicit preview-host allowlisting, readiness checks, consent checks and analytics query stripping remain in place.
- Existing logo SVG rendering changes in `SiteChrome.tsx` are preserved.

## Verification

Before editing, all 9 existing host/analytics tests passed. After editing, `node --test lib/hosts.test.ts lib/analytics.test.ts lib/site.test.ts` passes all 13 tests. The added coverage checks malformed authority/host input, spoofed forwarded-host and locale headers, both domains’ analytics readiness and guide-index allowlisting, internal www referrer exclusion, and the shared public configuration contract.

Focused ESLint passes for the changed TypeScript/TSX and tests. A whole-repository `tsc --noEmit` run initially reported only concurrent changes in `lib/colour-examples.test.ts`; the integrating agent must rerun it after those edits settle.

No domain configuration, deployments, DNS, email service or production analytics settings were changed. Public configuration contains no secrets. This pass does not change the set of supported locales.
