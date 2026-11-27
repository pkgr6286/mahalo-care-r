# Product form fields

Status: **implemented** · Chunk: **1**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `Field`, `inputCls`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 48 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/accounts-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/config-transfer.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/education-authoring.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/instrument-review.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/questionnaire-builder.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Preserve label wrapping, hint, React children and inputCls. This is the existing native-control styling contract, not a new input behavior library.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Pilot fidelity verification

- Definition: `artifacts/mahalo-care/src/components/kit.tsx:185-195`.
- Portable evidence: `../source-excerpts/form-fields.tsx.txt`.
- Source definitions compared byte-for-byte; only recorded import/extraction adaptations differ.
- Included in the 34 direct main-agent browser checks, successful package typecheck, production build and desktop/390 px screenshot review.

## Final public package surface

- `src/components/ui/form-fields.tsx`: inputCls, Field. SHA-256: dd3049a375a32637139d88a76cbb09fe49dbda8b54e42967c617b0553ba81ea6.

One family story: `src/preview/demos/form-fields.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
