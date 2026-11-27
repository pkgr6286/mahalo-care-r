# Product badges

Status: **implemented** · Chunk: **1**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `Pill`, `StatusPill`, `ProgramTag`, `SimLabel`, `toneFor`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 39 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/accounts-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/education-authoring.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/instrument-review.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ai/draft-card.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ai/draft-review-dialog.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Preserve existing tone names, status mapping, dot variant, null handling and all public props. Domain words in status mapping are examples, not eligibility or authorization policy.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Pilot fidelity verification

- Definition: `artifacts/mahalo-care/src/components/kit.tsx:38-78`.
- Portable evidence: `../source-excerpts/badges.tsx.txt`.
- Source definitions compared byte-for-byte; only recorded import/extraction adaptations differ.
- Included in the 34 direct main-agent browser checks, successful package typecheck, production build and desktop/390 px screenshot review.

## Final public package surface

- `src/components/ui/badges.tsx`: Tone, toneFor, Pill, StatusPill, ProgramTag, SimLabel. SHA-256: 4a5b2f6f3672aa639498521f994d1d35622b7b145fd8ae706e14f821d1897f38.

One family story: `src/preview/demos/badges.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
