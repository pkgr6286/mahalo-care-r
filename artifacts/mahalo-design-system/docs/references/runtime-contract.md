# Mahalo Care source runtime contract

## Authority and scope

The current product source in this project is authoritative for UI fidelity.
The official brand guide at https://mahalo.health/brand verifies identity,
typography and permitted asset treatments; its marketing-page layout is not the
component specification.

Source provenance and exact component paths are retained in the inventory and
family contracts. The product itself remains unchanged and is not a consumer of
this reusable donor.

## Styling

- Source: `artifacts/mahalo-care/src/index.css`, including Tailwind CSS 4,
  `tw-animate-css`, the typography plugin, `@theme inline`, the `.dark` custom
  variant, HSL-channel CSS variables and source base/utilities rules.
- Core token mapping covers all 32 roles in both modes. The source `.dark`
  declarations are identical to light; the donor preserves that fact.
- Tokens retain source HSL channel metadata next to portable hex values. The
  generator uses exact observed channels while the portable hex still matches;
  a changed token value falls back to normal hex-to-HSL conversion.
- Additional product variables (card/popover borders, brand accents, shadows
  and elevation) live in `tokens.json` extensions and are generated, not edited
  into output CSS.
- `scripts/theme-template.css` embeds the genuine font faces as data URIs.
  `scripts/product-runtime.css` retains the source heading hierarchy,
  selection/focus, motion, density and reduced-motion rules.
- `@source "./components"` makes exported component classes visible to a
  Tailwind 4 consuming app. A Tailwind 3 or non-Tailwind host needs an explicit
  adapter/compiled-style strategy; it must not be told to paste v4 directives.
- Product primary `Btn` is charcoal with an orange inset bottom rule. It is
  not a generic button painted with the semantic burnt-orange primary token.

## Type and assets

- Noto Sans Mahalo variable Latin WOFF2, weights 100–900.
- Victor Serif Smooth OTF, weights 400, 600 and 700; the source maps CSS weights
  500–600 to the 600 file and 700–900 to the 700 file.
- System monospace stack, including the source `SF Mono` family name.
- Use supplied Mahalo Care color/white lockups and color/white marks.
  Sanitized retained SVGs preserve genuine embedded PNG and font artwork;
  scripts, event handlers, foreign objects and external references are disallowed.
- `public/brand/` preview URLs are prefixed with `import.meta.env.BASE_URL`.
  Embedded font CSS does not depend on that URL or another artifact.
- Fonts, marks and trademarks remain subject to their respective owners' rights
  and applicable licensing; no independent resale/open-font/endorsement
  permission is granted.

## Components and behavior

All 68 families port the actual implementation, not lookalikes, across 69 modules. Retain
native props, defaults, sizes, status mapping, controlled input behavior and
Radix dialog behavior.

- React 19 preview; original source uses React. Do not claim React Native API
  parity, Vue components, or a tested React 18 adapter without verification.
- `cn` combines clsx and tailwind-merge.
- Radix `@radix-ui/react-dialog` remains the real modal behavior dependency.
- Lucide outline icons; source UI typically uses 14–20 px with restrained
  1.6–1.75 strokes, while some original helpers use library defaults. Prefer
  source props instead of inventing decorative symbols.
- Component imports are package-relative. No application `@/` alias, custom JSX
  runtime or patient/session provider is required.
- `ErrorState` uses a pure local copy of `errMsg`; it does not import the API
  client just to obtain error text.

## Application boundary

Never copy patient data, staff/customer identities, credentials, clinical
permissions, signatures, timers, billing calculations, service configuration or
care-program eligibility into the donor.

The authenticated shell, worklist filtering and chart review are composition
references, not a requirement to replace the target app's routes, schema,
authentication, authorization or backend.

## Known observations, not accessibility certification

The source uses small annotation text, an orange focus accent and some thin
neutral borders. Audit actual text/control contrast and target-app states;
do not claim blanket WCAG compliance from source fidelity. Recommended
accessibility improvements must be labeled separately from observed rules and
must not silently rewrite the original care app.

Source product Tabs have a role/selected-state implementation but need a distinct
keyboard/ARIA audit before being described as a complete WAI-ARIA tabs widget.
They are implemented with the source API unchanged. The separate retained Radix
tabs primitive supplies its own keyboard/ARIA behavior; it is not a silent
replacement for the product Tabs API. See `../VERIFICATION.md` for final coverage.
