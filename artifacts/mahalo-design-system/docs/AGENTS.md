# Instructions for consuming or maintaining this package

## Source authority

This is the Mahalo Care design-system donor. The user approved the five-family fidelity pilot. The final catalog contains 68 source-backed families, not a replacement application.

Read docs/references/component-inventory.md and the relevant docs/references/components/<family>.md before changing a cataloged component. Full retained implementations and source call-site examples are in those contracts; original application paths are provenance citations, not runtime dependencies. Original snapshots and pure excerpts are under docs/references/source-excerpts.

## What's here

- tokens.json: authoritative DTCG colors, font stacks, base spacing and radius; original HSL precision is preserved in source metadata.
- scripts/build-tokens.mjs + scripts/theme-template.css + scripts/product-runtime.css: regeneration, embedded fonts, original typography/density/motion runtime.
- src/index.css and src/generated/tokens.tsx: generated, never hand edit.
- src/components/ui: 69 source-faithful modules across 68 families. Product names are unprefixed; auxiliary source primitives are prefixed primitive-.
- src/hooks/use-mobile.tsx, src/hooks/use-toast.tsx and src/lib: pure source support; no clinical API.
- src/preview: reference-only stories and composition illustrations. Never replace a destination application's routes with this documentation browser.
- public/brand: sanitized genuine logos and real fonts. Copy the brand directory into a consuming web app's public directory.
- docs/references/catalog.json: per-family public exports, module paths, source consumer distinction and fidelity hashes.
- prompts: six copy/paste instructions covering adoption, audit, safe implementation, verification, new work and non-React translation.
- docs/PATTERNS.md and public/handbook.html: source-traced composition rules and illustrated guide.

## Exports

    @workspace/mahalo-design-system
    @workspace/mahalo-design-system/tokens
    @workspace/mahalo-design-system/styles.css
    @workspace/mahalo-design-system/components/ui/buttons
    @workspace/mahalo-design-system/components/ui/panel
    @workspace/mahalo-design-system/components/ui/primitive-select
    @workspace/mahalo-design-system/hooks/use-toast
    @workspace/mahalo-design-system/lib/utils

The package exports ./components/*, ./hooks/* and ./lib/* to matching .tsx source files; do not invent a root component barrel. All src source files, including utilities and hooks, use .tsx. Build/config scripts use .mjs or the existing Vite config.

## Consuming this design system

Follow docs/consuming-web.md and docs/migrating-web.md. Preserve the target app's backend, routing, content, role/permission behavior, forms, validation, analytics and persistence. Do not upgrade a framework, replace a major UI library or migrate data silently.

Use Btn/Field/Panel/PageHeader/Stat/Pill for the familiar product experience. Use a primitive only when its behavior is needed; do not rebuild a parallel styled control. Keep one package as source of truth, not per-page component copies. Read provider requirements before using compound components.

## Honesty and safety

Never invent a dark theme, brand lockup, new icon style, clinical eligibility or billing behavior. Keep genuine marks intact. Do not copy Groth co-branding, synthetic accounts, patient examples, real data, credentials, service URLs or auth controllers.

Source-defined Tabs, SearchTrigger wording and ShowMore's fixed 15-label are documented inherited limitations, not claims of generic domain/accessibility completeness. Any correction must be an explicit, reviewed extension, not an undocumented source-fidelity claim.

After edits run tokens, typecheck, build and the relevant local checks. See VERIFICATION.md for tested scope; do not claim a clean install, target-app migration, native library or full WCAG certification without actually verifying it.
