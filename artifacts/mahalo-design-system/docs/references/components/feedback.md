# Product feedback states

Status: **implemented** · Chunk: **1**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `SkeletonRows`, `EmptyState`, `ErrorState`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 36 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/accounts-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/education-authoring.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/instrument-review.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ai/ai-review-metrics.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/attachments/patient-attachments.tsx`.

## Dependencies and boundaries
- Families: buttons.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Preserve retry callback, unknown-error formatting and empty/loading states. Port errMsg only as a pure local adapter, never the care API client.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Pilot fidelity verification

- Definition: `artifacts/mahalo-care/src/components/kit.tsx:148-182`.
- Portable evidence: `../source-excerpts/feedback.tsx.txt`.
- Source definitions compared byte-for-byte; only recorded import/extraction adaptations differ.
- Included in the 34 direct main-agent browser checks, successful package typecheck, production build and desktop/390 px screenshot review.

## Final public package surface

- `src/components/ui/feedback.tsx`: SkeletonRows, ErrorState, EmptyState. SHA-256: 5e713dbe5c62a5668168070738d2820b87a369b689b30e77bd4484cc8eabcd43.

One family story: `src/preview/demos/feedback.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
