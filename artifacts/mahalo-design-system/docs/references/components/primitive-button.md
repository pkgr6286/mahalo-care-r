# Primitive: button

Status: **pending** · Chunk: **3**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/ui/button.tsx:1-65`.
- Export set: retain the complete source module export set when this chunk is ported.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 6 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/ui/alert-dialog.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ui/calendar.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ui/carousel.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ui/input-group.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ui/pagination.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `@radix-ui/react-slot`, `class-variance-authority`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.
