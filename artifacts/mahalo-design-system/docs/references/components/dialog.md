# Dialog

Status: **implemented** · Chunk: **1**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/ui/dialog.tsx:1-120`.
- Export set: retain the complete source module export set when this chunk is ported.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 30 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/accounts-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/config-transfer.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/education-authoring.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/instrument-review.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/admin/questionnaire-builder.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `@radix-ui/react-dialog`, `lucide-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Retain @radix-ui/react-dialog behavior, portal, focus management, Escape and overlay dismissal, accessible title/description and all original exports. Do not replace with a lookalike.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Pilot fidelity verification

- Definition: `artifacts/mahalo-care/src/components/ui/dialog.tsx:1-120`.
- Portable evidence: `../source-excerpts/dialog.tsx.txt`.
- Source definitions compared byte-for-byte; only recorded import/extraction adaptations differ.
- Included in the 34 direct main-agent browser checks, successful package typecheck, production build and desktop/390 px screenshot review.

## Final public package surface

- `src/components/ui/dialog.tsx`: Dialog, DialogPortal, DialogOverlay, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription. SHA-256: ea32621c7aadddae0f0e0fff3eb3c111bc5b2df20260a854b11214ec994fef48.

One family story: `src/preview/demos/dialog.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
