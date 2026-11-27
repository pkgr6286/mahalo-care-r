# Verification and honest limits

Verified 27 November 2026. This is the final catalog report; `PILOT-VERIFICATION.md`
is an earlier historical checkpoint, not the present scope.

## What passed

| Check | Result |
|---|---|
| Source fidelity | 90 original module/declaration comparisons passed. Imports, extraction and one documented equivalent private type alias are the only adaptations. |
| Package integrity | 1,660 checks passed: all 68 families, 69 implementation modules, 68 real stories, public exports, source hashes, relative import boundaries, token mappings, fonts and genuine assets. |
| Independent installation | Copied only this artifact, without workspace dependencies, parent TypeScript configuration, application code, API server or a database. A standalone frozen-lockfile installation, typecheck and production build passed. |
| Independent development boot | Started that isolated artifact in development mode without a Replit project ID. All 68 families rendered without the care app, backend or runtime errors. |
| Production browser catalog | 244 checks passed against that independent production build under a non-root URL prefix. All 68 families rendered at desktop and 390-pixel phone widths, without page-level horizontal overflow. |
| Real interactions | Verified controlled fields, disabled buttons, confirmations, pagination, progressive lists, forms and validation, dialogs, focus containment/return, Escape, menus, select, tabs, calendar, carousel, notifications, sheets, drawer, slider and resizable panels. |
| Modes and motion | Both source token mappings matched exactly; reduced-motion and mobile navigation behavior were checked. The source `.dark` mapping is light-compatible, not a newly invented dark theme. |
| Separate consumer | A second small app installed the donor through a local package dependency and imported the public stylesheet and component exports. Its strict TypeScript check, production build and 11 browser checks passed, including real fonts, base-prefixed genuine logo, Panel radius, charcoal/orange-inset Btn, local handlers, input state, dialog focus/Escape and phone fit. |
| Network/data boundary | Catalog and consumer checks made no care API requests or HTTP mutations. No patient records, authentication, clinical workflows or database were needed. |
| Runtime console | The independent production catalog completed with no browser errors or warnings; the consumer completed with no runtime errors. |
| Visual review | The desktop catalog, phone layout and illustrated offline handbook were inspected. |

Exact package versions and the standalone dependency graph are retained in
`package.json` and `pnpm-lock.yaml`. Verified with Node 24.22.3, pnpm 10.26.1,
TypeScript 5.9.3, React 19.1.0, Vite 7.3.7 and Tailwind CSS 4.3.3.

## What this does not certify

- It does not certify every possible prop combination, assistive-technology
  interaction, browser, target application, legal brand permission or WCAG level.
- The second app is an isolated integration fixture, not a migration of an unseen
  customer app. Every destination still needs the route/role/state audit and
  regression checks in the supplied prompts.
- Other frameworks need deliberate adapters. No React Native component library,
  native font integration or PDF composite-glyph compatibility is claimed.
- Source quirks remain explicitly documented in `RIGHTS-AND-LIMITS.md`; they were
  not silently changed in the care product.
- Retained compatible dependencies may carry upstream deprecation notices.
  Vite also notes that the shared foundations module is eagerly available because
  story helpers use it; individual component-story modules remain lazy-loaded.
  These notices did not prevent installation, typechecking, building or runtime
  checks and are not represented as a security audit.

## Reproducing the checks

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm check:catalog
# Start the preview, then supply its actual URL:
pnpm check:browser http://127.0.0.1:5173/
```

The browser scripts require Chromium and support `CHROMIUM_PATH`. Adapt the URL
to the actual configured port/base path. The optional source-fidelity check needs
an explicitly supplied, authorized original source directory; building and using
the donor does not.
